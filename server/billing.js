export const STRIPE_VERSION = '2026-11-18.endive';
export const TERMS_VERSION = 'powergym-fixed-term-v1';
export const EXPECTED_ACCOUNT = 'acct_1TPQXqCgrIH1pyKg';
export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const objectId = value => typeof value === 'string' ? value : value?.id;
export const nowSeconds = () => Math.floor(Date.now() / 1000);
export function parseOffer(input) {
  const amount = String(input.monthlyAmount ?? '').trim();
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(amount)) throw new HttpError(400, 'Enter an AED amount with up to two decimal places.');
  const [whole, fraction = ''] = amount.split('.');
  const amountMinor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (amountMinor < 200 || amountMinor > 1000000) throw new HttpError(400, 'Monthly amount must be between AED 2 and AED 10,000.');
  const months = Number(input.months);
  if (![3, 6, 12].includes(months)) throw new HttpError(400, 'Choose 3, 6 or 12 months.');
  const email = String(input.email || '').trim().toLowerCase();
  const name = String(input.name || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'Enter a valid customer email.');
  if (!name || name.length > 100) throw new HttpError(400, 'Enter a customer name of up to 100 characters.');
  return {amountMinor, months, email, name};
}
export const money = amount => `AED ${(amount / 100).toFixed(2)}`;
export function agreement(offer) {
  return `${money(offer.amount_minor)} today, then ${offer.months - 1} monthly payments of ${money(offer.amount_minor)}. Total ${money(offer.amount_minor * offer.months)} over ${offer.months} months. You authorise Power Gym to save your card with Stripe for these payments. No automatic renewal after the term. Contact info@powergymuae.com about cancellation or refunds.`;
}
export function addCalendarMonth(timestamp) {
  const date = new Date(timestamp * 1000), day = date.getUTCDate();
  date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + 1);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return Math.floor(date.getTime() / 1000);
}
function encodeForm(value, prefix, out) {
  if (value === undefined || value === null) return;
  if (typeof value === 'object') for (const [key, child] of Object.entries(value)) encodeForm(child, prefix ? `${prefix}[${key}]` : key, out);
  else out.append(prefix, String(value));
}
export function stripeClient(env, fetcher = fetch) {
  return async (path, data, key) => {
    const body = new URLSearchParams(); if (data) encodeForm(data, '', body);
    const response = await fetcher(`https://api.stripe.com/v1/${path}`, {
      method: data ? 'POST' : 'GET',
      headers: {Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Stripe-Version': STRIPE_VERSION,
        ...(data ? {'Content-Type': 'application/x-www-form-urlencoded'} : {}), ...(key ? {'Idempotency-Key': key} : {})},
      ...(data ? {body} : {}), signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok) {
      // Never return provider request bodies, API keys, customer data or raw errors to clients.
      throw new HttpError(response.status === 429 ? 503 : 502, 'Stripe could not complete this request. Please retry or contact the gym.');
    }
    return result;
  };
}
export function checkoutParameters(offer, origin) {
  return {mode: 'payment', customer_creation: 'always', customer_email: offer.email,
    client_reference_id: offer.id, payment_method_types: ['card'],
    line_items: [{price_data: {currency: 'aed', unit_amount: offer.amount_minor,
      product_data: {name: `Power Gym · ${offer.months}-month membership`, description: `First of ${offer.months} monthly payments. Total ${money(offer.amount_minor * offer.months)}.`}}, quantity: 1}],
    payment_intent_data: {setup_future_usage: 'off_session', metadata: {application: 'powergym', offer_id: offer.id}},
    metadata: {application: 'powergym', offer_id: offer.id, terms_version: TERMS_VERSION},
    custom_text: {submit: {message: agreement(offer)}},
    success_url: `${origin}/join/${offer.token}?checkout=complete`, cancel_url: `${origin}/join/${offer.token}?checkout=cancelled`,
    expires_at: offer.checkout_started_at + 24 * 3600,
  };
}
export function scheduleParameters(offer, session, paymentIntent, priceId, paidAt) {
  return {customer: objectId(session.customer), start_date: addCalendarMonth(paidAt), end_behavior: 'cancel',
    default_settings: {collection_method: 'charge_automatically', default_payment_method: objectId(paymentIntent.payment_method)},
    metadata: {application: 'powergym', offer_id: offer.id, terms_version: TERMS_VERSION},
    phases: [{items: [{price: priceId, quantity: 1}], duration: {interval: 'month', interval_count: offer.months - 1},
      proration_behavior: 'none', metadata: {application: 'powergym', offer_id: offer.id}}],
  };
}
export async function verifyWebhook(raw, header, secret, now = nowSeconds()) {
  if (!secret || !header) throw new HttpError(400, 'Invalid webhook signature.');
  const parts = header.split(',').map(part => part.split('='));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!/^\d+$/.test(timestamp || '') || Math.abs(now - Number(timestamp)) > 300) throw new HttpError(400, 'Invalid webhook signature.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`)));
  const valid = signatures.some(signature => {
    if (!/^[a-f0-9]{64}$/i.test(signature || '')) return false;
    let diff = 0; for (let i = 0; i < digest.length; i++) diff |= digest[i] ^ parseInt(signature.slice(i * 2, i * 2 + 2), 16);
    return diff === 0;
  });
  if (!valid) throw new HttpError(400, 'Invalid webhook signature.');
  try { return JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid event.'); }
}
