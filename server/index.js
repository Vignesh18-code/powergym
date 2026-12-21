import {handleChat} from './chat.js';
import {HttpError, parseOffer, agreement, TERMS_VERSION, EXPECTED_ACCOUNT, objectId, nowSeconds, stripeClient, checkoutParameters, scheduleParameters, addCalendarMonth, verifyWebhook} from './billing.js';
const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'}});
const first = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const run = (db, sql, ...args) => db.prepare(sql).bind(...args).run();
const rows = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const idPattern = /^[0-9a-f-]{36}$/;
const tokenPattern = /^[0-9a-f]{64}$/;
const staffEmail = env => (env.BILLING_STAFF_EMAIL || 'vignesh.teach01@gmail.com').toLowerCase();
export function requireStaff(request, env) {
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email')?.toLowerCase();
  if (!id || email !== staffEmail(env)) throw new HttpError(403, 'Sign in with the authorised Power Gym staff account.');
  return id;
}
export function checkOrigin(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) throw new HttpError(403, 'Invalid request origin.');
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new HttpError(415, 'Use application/json.');
}
export function configuration(env) {
  const mode = env.BILLING_MODE === 'live' ? 'live' : 'test';
  const checks = {database: !!env.DB, stripeKey: !!env.STRIPE_SECRET_KEY,
    webhookSecret: !!env.STRIPE_WEBHOOK_SECRET, enabled: env.BILLING_ENABLED === 'true',
    publicEndpoint: env.BILLING_PUBLIC_ENDPOINT_READY === 'true',
    origin: /^https:\/\//.test(env.APP_ORIGIN || '')};
  const keyMode = new RegExp(`^(sk|rk)_${mode}_`).test(env.STRIPE_SECRET_KEY || '');
  return {mode, ready: Object.values(checks).every(Boolean) && keyMode, checks, keyMode};
}
function requireReady(env) {
  if (!configuration(env).ready) throw new HttpError(503, 'Online payments are not available yet. Please contact Power Gym.');
}
async function body(request) {
  const text = await request.text();
  if (text.length > 16000) throw new HttpError(413, 'Request too large.');
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'Invalid JSON.'); }
}
function publicOffer(offer, env) {
  return {months: offer.months, amountMinor: offer.amount_minor, totalMinor: offer.amount_minor * offer.months,
    status: offer.status, mode: offer.mode, expiresAt: offer.expires_at, agreement: agreement(offer),
    ready: configuration(env).ready && offer.mode === configuration(env).mode, termEnd: offer.term_end,
    nextPaymentAt: offer.next_payment_at, contact: 'info@powergymuae.com'};
}
async function acquire(db, id) {
  const now = nowSeconds();
  const result = await run(db, 'UPDATE membership_offers SET lease_until = ? WHERE id = ? AND lease_until < ?', now + 90, id, now);
  if (!result.meta.changes) throw new HttpError(409, 'This membership is being updated. Please retry shortly.');
}
async function release(db, id) { await run(db, 'UPDATE membership_offers SET lease_until = 0 WHERE id = ?', id); }
async function findSchedule(api, customer, offerId) {
  let after;
  for (let page = 0; page < 6; page++) {
    const list = await api(`subscription_schedules?customer=${encodeURIComponent(customer)}&limit=100${after ? `&starting_after=${encodeURIComponent(after)}` : ''}`);
    const found = list.data.find(item => item.metadata?.application === 'powergym' && item.metadata?.offer_id === offerId);
    if (found) return found;
    if (!list.has_more) return null;
    after = list.data.at(-1)?.id;
  }
  throw new HttpError(503, 'Schedule lookup needs staff review.');
}
export async function fulfilCheckout(db, env, sessionId, api = stripeClient(env)) {
  const original = await first(db, 'SELECT * FROM membership_offers WHERE checkout_id = ?', sessionId);
  if (!original) return;
  await acquire(db, original.id);
  try {
    const offer = await first(db, 'SELECT * FROM membership_offers WHERE id = ?', original.id);
    if (offer.schedule_id) return;
    const session = await api(`checkout/sessions/${encodeURIComponent(sessionId)}`);
    if (session.metadata?.offer_id !== offer.id || session.metadata?.application !== 'powergym' || session.mode !== 'payment' || session.currency !== 'aed' || session.amount_total !== offer.amount_minor || !!session.livemode !== (offer.mode === 'live')) throw new HttpError(409, 'Payment details require staff review.');
    if (session.payment_status !== 'paid') {
      if (session.status === 'expired') await run(db, "UPDATE membership_offers SET status = 'expired', updated_at = ? WHERE id = ?", nowSeconds(), offer.id);
      return;
    }
    const intent = await api(`payment_intents/${encodeURIComponent(objectId(session.payment_intent))}?expand[]=latest_charge`);
    if (intent.status !== 'succeeded' || objectId(intent.customer) !== objectId(session.customer) || !objectId(intent.payment_method) || intent.amount_received !== offer.amount_minor) throw new HttpError(409, 'Payment is awaiting verification.');
    const paidAt = intent.latest_charge?.created;
    if (!Number.isInteger(paidAt)) throw new HttpError(502, 'Stripe payment time is unavailable.');
    await db.batch([
      db.prepare("INSERT INTO billing_payments (id,offer_id,kind,amount_minor,currency,status,occurred_at,paid_at) VALUES (?,?,?,?,?,'paid',?,?) ON CONFLICT(id) DO UPDATE SET status='paid',paid_at=excluded.paid_at").bind(intent.id, offer.id, 'initial', offer.amount_minor, 'aed', paidAt, paidAt),
      db.prepare("UPDATE membership_offers SET status='paid',customer_id=?,payment_intent_id=?,updated_at=? WHERE id=?").bind(objectId(session.customer), intent.id, nowSeconds(), offer.id),
    ]);
    // Recover a Stripe success followed by a database/network failure, even after
    // Stripe's 24-hour idempotency retention. Never create a second schedule.
    let schedule = await findSchedule(api, objectId(session.customer), offer.id);
    if (!schedule) {
      if (addCalendarMonth(paidAt) <= nowSeconds()) throw new HttpError(409, 'First renewal date has passed. Staff must review this membership before scheduling payments.');
      let priceId = offer.price_id;
      if (!priceId) {
        const price = await api('prices', {currency: 'aed', unit_amount: offer.amount_minor, recurring: {interval: 'month'},
          product_data: {name: `Power Gym ${offer.months}-month membership`}, metadata: {application: 'powergym', offer_id: offer.id}}, `powergym-price-${offer.id}`);
        priceId = price.id;
        await run(db, 'UPDATE membership_offers SET price_id=? WHERE id=?', priceId, offer.id);
      }
      schedule = await api('subscription_schedules', scheduleParameters(offer, session, intent, priceId, paidAt), `powergym-schedule-${offer.id}`);
    }
    if (schedule.end_behavior !== 'cancel') throw new HttpError(409, 'Schedule end behaviour requires staff review.');
    await run(db, "UPDATE membership_offers SET schedule_id=?,subscription_id=?,status=?,next_payment_at=?,term_end=?,last_error=NULL,updated_at=? WHERE id=?",
      schedule.id, objectId(schedule.subscription) || null, schedule.status === 'not_started' ? 'scheduled' : schedule.status,
      schedule.phases?.[0]?.start_date || null, schedule.phases?.at(-1)?.end_date || null, nowSeconds(), offer.id);
  } catch (error) {
    await run(db, 'UPDATE membership_offers SET last_error=?,updated_at=? WHERE id=?', 'Payment setup needs attention. Use Refresh status to retry, or review this membership in Stripe.', nowSeconds(), original.id);
    throw error;
  } finally { await release(db, original.id); }
}
async function syncSchedule(db, api, scheduleId) {
  const schedule = await api(`subscription_schedules/${encodeURIComponent(scheduleId)}`);
  const offer = await first(db, 'SELECT * FROM membership_offers WHERE schedule_id=?', schedule.id);
  if (!offer) return;
  let status = schedule.status === 'not_started' ? 'scheduled' : schedule.status;
  let next = schedule.status === 'not_started' ? schedule.phases?.[0]?.start_date : null;
  if (schedule.status === 'active' && schedule.subscription) {
    const sub = await api(`subscriptions/${encodeURIComponent(objectId(schedule.subscription))}`);
    status = sub.status; next = sub.items?.data?.[0]?.current_period_end || sub.current_period_end || null;
  }
  await run(db, 'UPDATE membership_offers SET status=?,subscription_id=?,next_payment_at=?,term_end=?,updated_at=? WHERE id=?',
    status, objectId(schedule.subscription) || offer.subscription_id, next, schedule.phases?.at(-1)?.end_date || offer.term_end, nowSeconds(), offer.id);
}
async function syncInvoice(db, api, invoiceId) {
  // Read the latest invoice: delayed failure events cannot overwrite a later payment.
  const invoice = await api(`invoices/${encodeURIComponent(invoiceId)}`);
  const subscriptionId = objectId(invoice.parent?.subscription_details?.subscription || invoice.subscription);
  if (!subscriptionId) return;
  const sub = await api(`subscriptions/${encodeURIComponent(subscriptionId)}`);
  const scheduleId = objectId(sub.schedule);
  const offer = await first(db, 'SELECT * FROM membership_offers WHERE subscription_id=? OR schedule_id=?', subscriptionId, scheduleId || '');
  if (!offer || invoice.currency !== 'aed' || objectId(invoice.customer) !== offer.customer_id) return;
  const status = invoice.status === 'paid' ? 'paid' : invoice.status === 'void' ? 'void' : invoice.status === 'uncollectible' ? 'uncollectible' : invoice.attempted ? 'failed' : 'open';
  const invoiceUrl = typeof invoice.hosted_invoice_url === 'string' && invoice.hosted_invoice_url.startsWith('https://invoice.stripe.com/') ? invoice.hosted_invoice_url : null;
  await run(db, `INSERT INTO billing_payments (id,offer_id,kind,amount_minor,currency,status,occurred_at,paid_at,invoice_url,attempt_count)
    VALUES (?,?,'renewal',?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,paid_at=excluded.paid_at,invoice_url=excluded.invoice_url,attempt_count=excluded.attempt_count,amount_minor=excluded.amount_minor`,
    invoice.id, offer.id, invoice.status === 'paid' ? invoice.amount_paid : invoice.amount_due, 'aed', status, invoice.created, invoice.status_transitions?.paid_at || null, invoiceUrl, invoice.attempt_count || 0);
  if (offer.schedule_id) await syncSchedule(db, api, offer.schedule_id);
}
const webhookTypes = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.expired',
  'invoice.paid', 'invoice.payment_failed', 'invoice.payment_action_required', 'invoice.marked_uncollectible', 'invoice.voided',
  'customer.subscription.updated', 'customer.subscription.deleted', 'subscription_schedule.updated', 'subscription_schedule.completed', 'subscription_schedule.canceled', 'subscription_schedule.aborted', 'subscription_schedule.released']);
export async function processEvent(db, env, event, api = stripeClient(env)) {
  if (!webhookTypes.has(event.type)) return;
  if (event.account && event.account !== EXPECTED_ACCOUNT) throw new HttpError(400, 'Wrong Stripe account.');
  if (!!event.livemode !== (configuration(env).mode === 'live')) throw new HttpError(400, 'Wrong Stripe mode.');
  if (await first(db, 'SELECT id FROM stripe_events WHERE id=?', event.id)) return;
  const obj = event.data?.object;
  if (!obj?.id) throw new HttpError(400, 'Missing event object.');
  if (event.type.startsWith('checkout.session.')) await fulfilCheckout(db, env, obj.id, api);
  else if (event.type.startsWith('invoice.')) await syncInvoice(db, api, obj.id);
  else if (event.type.startsWith('subscription_schedule.')) await syncSchedule(db, api, obj.id);
  else {
    const offer = await first(db, 'SELECT * FROM membership_offers WHERE subscription_id=? OR schedule_id=?', obj.id, objectId(obj.schedule) || '');
    if (offer?.schedule_id) await syncSchedule(db, api, offer.schedule_id);
  }
  // Only acknowledge a processed event after every dependent write succeeded.
  await run(db, 'INSERT OR IGNORE INTO stripe_events (id,type,created_at,processed_at) VALUES (?,?,?,?)', event.id, event.type, event.created, nowSeconds());
}
export async function handleApi(request, env) {
  const url = new URL(request.url), path = url.pathname, db = env.DB;
  // Public AI assistant; it sets its own CORS headers and never needs the database.
  if (path === '/api/chat') return handleChat(request, env);
  if (path === '/api/stripe/webhook' && request.method === 'POST') {
    if (!db || !env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) throw new HttpError(503, 'Webhook is not configured.');
    const raw = await request.text(); if (raw.length > 1000000) throw new HttpError(413, 'Payload too large.');
    const event = await verifyWebhook(raw, request.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET);
    await processEvent(db, env, event); return json({received: true});
  }
  if (path.startsWith('/api/staff/')) {
    const user = requireStaff(request, env);
    if (request.method === 'POST') checkOrigin(request);
    if (path === '/api/staff/config' && request.method === 'GET') return json({...configuration(env), staffEmail: staffEmail(env)});
    if (!db) throw new HttpError(503, 'Membership database is not configured.');
    if (path === '/api/staff/offers' && request.method === 'GET') {
      const offers = await rows(db, `SELECT o.*, (SELECT COUNT(*) FROM billing_payments p WHERE p.offer_id=o.id AND p.status='paid') paid_count,
        (SELECT COUNT(*) FROM billing_payments p WHERE p.offer_id=o.id AND p.status='failed') failed_count FROM membership_offers o ORDER BY created_at DESC LIMIT 100`);
      return json({offers});
    }
    if (path === '/api/staff/offers' && request.method === 'POST') {
      const input = await body(request), parsed = parseOffer(input), id = input.requestId;
      if (!idPattern.test(id || '')) throw new HttpError(400, 'Invalid request identifier.');
      const existing = await first(db, 'SELECT * FROM membership_offers WHERE id=?', id);
      if (existing) {
        if (existing.email !== parsed.email || existing.name !== parsed.name || existing.amount_minor !== parsed.amountMinor || existing.months !== parsed.months) throw new HttpError(409, 'This request was already used for a different membership.');
        return json({offer: existing});
      }
      const token = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
      const now = nowSeconds();
      await run(db, `INSERT INTO membership_offers (id,token,name,email,amount_minor,months,mode,created_at,expires_at,created_by,terms_version,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, token, parsed.name, parsed.email, parsed.amountMinor, parsed.months, configuration(env).mode, now, now + 7 * 86400, user, TERMS_VERSION, now);
      return json({offer: await first(db, 'SELECT * FROM membership_offers WHERE id=?', id)}, 201);
    }
    const match = path.match(/^\/api\/staff\/offers\/([0-9a-f-]{36})(?:\/(refresh|revoke))?$/);
    if (match) {
      const offer = await first(db, 'SELECT * FROM membership_offers WHERE id=?', match[1]);
      if (!offer) throw new HttpError(404, 'Membership not found.');
      if (request.method === 'GET' && !match[2]) return json({offer, payments: await rows(db, 'SELECT * FROM billing_payments WHERE offer_id=? ORDER BY occurred_at DESC', offer.id)});
      if (request.method === 'POST' && match[2] === 'refresh') {
        if (!env.STRIPE_SECRET_KEY) throw new HttpError(503, 'Stripe is not connected yet.');
        if (offer.mode !== configuration(env).mode) throw new HttpError(409, 'Switch Stripe mode before refreshing this record.');
        const api = stripeClient(env);
        if (offer.checkout_id) await fulfilCheckout(db, env, offer.checkout_id, api);
        const current = await first(db, 'SELECT * FROM membership_offers WHERE id=?', offer.id);
        if (current.schedule_id) {
          await syncSchedule(db, api, current.schedule_id);
          const invoices = await api(`invoices?customer=${encodeURIComponent(current.customer_id)}&limit=100`);
          for (const invoice of invoices.data) await syncInvoice(db, api, invoice.id);
        }
        return json({ok: true});
      }
      if (request.method === 'POST' && match[2] === 'revoke') {
        await acquire(db, offer.id);
        try {
          const current = await first(db, 'SELECT * FROM membership_offers WHERE id=?', offer.id);
          if (current.checkout_started_at || current.payment_intent_id) throw new HttpError(409, 'Checkout has already started. Review it in Stripe before making changes.');
          await run(db, "UPDATE membership_offers SET status='revoked',updated_at=? WHERE id=?", nowSeconds(), offer.id);
        } finally { await release(db, offer.id); }
        return json({ok: true});
      }
    }
  }
  const match = path.match(/^\/api\/membership\/([0-9a-f]{64})(?:\/(checkout|status))?$/);
  if (match && tokenPattern.test(match[1])) {
    if (!db) throw new HttpError(503, 'Membership payments are not configured.');
    const offer = await first(db, 'SELECT * FROM membership_offers WHERE token=?', match[1]);
    if (!offer) throw new HttpError(404, 'This membership link was not found.');
    if (request.method === 'GET' && (!match[2] || match[2] === 'status')) return json(publicOffer(offer, env));
    if (request.method === 'POST' && match[2] === 'checkout') {
      checkOrigin(request); requireReady(env);
      if (offer.mode !== configuration(env).mode) throw new HttpError(409, 'This link belongs to a different payment mode. Ask the gym for a new link.');
      if ((await body(request)).consent !== true) throw new HttpError(400, 'Please authorise the fixed monthly payment plan.');
      await acquire(db, offer.id);
      try {
        const current = await first(db, 'SELECT * FROM membership_offers WHERE id=?', offer.id);
        if (['revoked','expired'].includes(current.status) || current.expires_at <= nowSeconds()) throw new HttpError(410, 'This link has expired. Ask the gym for a new link.');
        if (current.payment_intent_id || current.schedule_id) throw new HttpError(409, 'This membership has already been paid.');
        const api = stripeClient(env);
        const account = await api('account');
        if (account.id !== EXPECTED_ACCOUNT) throw new HttpError(503, 'Stripe account configuration needs attention.');
        if (current.checkout_id) {
          const session = await api(`checkout/sessions/${encodeURIComponent(current.checkout_id)}`);
          if (session.status !== 'open') throw new HttpError(409, 'This checkout is complete or expired. Contact the gym if you need help.');
          return json({url: session.url});
        }
        if (!current.checkout_started_at) {
          current.checkout_started_at = nowSeconds();
          await run(db, 'UPDATE membership_offers SET checkout_started_at=?,consent_at=? WHERE id=?', current.checkout_started_at, current.checkout_started_at, current.id);
        }
        // A lost response is retried with the same key and exact parameters. Never
        // recreate a session outside Stripe's minimum idempotency retention window.
        if (nowSeconds() - current.checkout_started_at > 23 * 3600) throw new HttpError(410, 'Checkout has expired. Ask the gym for a new link.');
        const origin = new URL(env.APP_ORIGIN).origin;
        const session = await api('checkout/sessions', checkoutParameters(current, origin), `powergym-checkout-${current.id}`);
        if (!session.url?.startsWith('https://checkout.stripe.com/') || !!session.livemode !== (current.mode === 'live')) throw new HttpError(502, 'Invalid Stripe checkout configuration.');
        await run(db, "UPDATE membership_offers SET checkout_id=?,checkout_url=?,status='checkout_open',updated_at=? WHERE id=?", session.id, session.url, nowSeconds(), current.id);
        return json({url: session.url});
      } finally { await release(db, offer.id); }
    }
  }
  throw new HttpError(404, 'Not found.');
}
export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env);
      if (!env.ASSETS) return new Response('Assets unavailable', {status: 503});
      const isPage = url.pathname === '/' || url.pathname.startsWith('/staff/') || url.pathname.startsWith('/join/');
      const assetUrl = new URL(request.url); if (isPage) assetUrl.pathname = '/';
      const result = await env.ASSETS.fetch(new Request(assetUrl, request));
      const response = new Response(result.body, result);
      response.headers.set('X-Content-Type-Options', 'nosniff');
      if (url.pathname.startsWith('/join/') || url.pathname.startsWith('/staff/')) {
        response.headers.set('Cache-Control', 'no-store'); response.headers.set('Referrer-Policy', 'no-referrer'); response.headers.set('X-Robots-Tag', 'noindex, nofollow');
      }
      return response;
    } catch (error) {
      return json({error: error instanceof HttpError ? error.message : 'Something went wrong. Please retry or contact Power Gym.'}, error instanceof HttpError ? error.status : 500);
    }
  },
};
