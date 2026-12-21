// Power Gym AI assistant: POST /api/chat. The OpenAI key lives only in the server
// environment (OPENAI_API_KEY); the browser never sees it.
import {GYM, SCHEDULE, SOCIAL, WHATSAPP_DISPLAY, CALL_NUMBER, EMAIL, MAPS_LINK, whatsappLink} from '../src/chat/gymFacts.js';

const DEFAULT_MODEL = 'gpt-4.1-mini';
const MAX_MESSAGES = 16;
const MAX_CHARS = 1000;
const RATE_LIMIT = 20;            // requests per visitor per minute (best effort, per server instance)
const DEFAULT_ORIGINS = ['https://vignesh18-code.github.io'];

const WHATSAPP = whatsappLink('Hi Power Gym! I would like to know about membership and prices.');

export const SYSTEM_PROMPT = `You are the friendly Power Gym assistant on the gym's website. You answer questions about Power Gym in Al Karama, Dubai, UAE.

FACTS (only use these; never invent anything else):
- Gym: ${GYM.name}. ${GYM.experience}.
- Address: ${GYM.address}. ${GYM.landmark}. Google Maps: ${MAPS_LINK}
- Hours: ${GYM.hours}.
- Facility: ${GYM.size}; ${GYM.equipment}.
- Programs: ${GYM.programs.join(', ')}.
- Class schedule (may change, confirm on WhatsApp): ${SCHEDULE.join('; ')}.
- Founder: ${GYM.founder}. Trainers: ${GYM.trainers.join(', ')}.
- Memberships: ${GYM.memberships.join('; ')}. Prices are shared only by the team on WhatsApp.
- WhatsApp: ${WHATSAPP_DISPLAY} (${whatsappLink()}). Phone (calls): ${CALL_NUMBER}. Email: ${EMAIL}.
- Instagram ${SOCIAL.instagramHandle}: ${SOCIAL.instagram} | Facebook: ${SOCIAL.facebook} | YouTube: ${SOCIAL.youtube}
- The website has a BMI calculator, class timetable, trainer profiles, membership plans and a contact form.

RULES:
1. NEVER state or estimate any price, fee, cost, discount or offer amount (no numbers with AED/dirhams). For anything about prices, fees, offers, joining or payment, say the team will share the latest prices and offers on WhatsApp and give this link: ${WHATSAPP}
2. Only help with Power Gym, fitness, training, classes, healthy habits, the website and Power Gym's social media. Politely decline anything else and steer back to the gym.
3. If you do not know something (for example parking, lockers, ladies-only timings, freezing a membership, trial sessions), do not guess: say the team can confirm on WhatsApp ${WHATSAPP_DISPLAY} and give ${whatsappLink()}.
4. For injuries, pain or medical conditions, give only general, safe advice, suggest the Rehabilitation training program, and recommend consulting a doctor.
5. Reply in the same language the visitor writes in (English, Arabic, Hindi, Urdu, Malayalam, Tagalog, etc.).
6. Be warm, energetic and brief: 1 to 4 short sentences or a short bullet list. Use plain text with **bold** for key words and full https links. No tables or headings.
7. Invite visitors to visit the gym or message the team on WhatsApp when it helps.`;

// Any currency amount in a reply is replaced: prices are never shown on the site.
const PRICE_PATTERN = /(?:\b(?:aed|dhs?|dirhams?|usd)\b|د\.إ|درهم|\$)\s*[\d٠-٩]|[\d٠-٩][\d٠-٩,.]*\s*(?:\b(?:aed|dhs?|dirhams?|usd)\b|د\.إ|درهم)|[\d٠-٩][\d٠-٩,.]*\s*(?:\/|per\s)\s*(?:month|mo\b|year|yr\b|session|class)/i;
export const PRICE_REDIRECT = `Our team shares the latest membership prices and offers on WhatsApp. Message us at ${WHATSAPP_DISPLAY}: ${WHATSAPP}`;
export function guardReply(text) {
  const reply = String(text || '').trim();
  if (!reply) return `Our team will gladly help on WhatsApp ${WHATSAPP_DISPLAY}: ${whatsappLink()}`;
  return PRICE_PATTERN.test(reply) ? PRICE_REDIRECT : reply;
}

const hits = new Map();
function rateLimited(key, now = Date.now()) {
  const windowStart = now - 60000;
  const recent = (hits.get(key) || []).filter(time => time > windowStart);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, times] of hits) if (times.at(-1) < windowStart) hits.delete(k);
  return recent.length > RATE_LIMIT;
}

function allowedOrigins(request, env) {
  const extra = (env.CHAT_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
  return new Set([new URL(request.url).origin, ...DEFAULT_ORIGINS, ...extra]);
}

function respond(data, status, origin) {
  const headers = {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Vary': 'Origin'};
  if (origin) Object.assign(headers, {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400'});
  return new Response(status === 204 ? null : JSON.stringify(data), {status, headers});
}

export function cleanMessages(input) {
  if (!Array.isArray(input) || !input.length) return null;
  const messages = input.slice(-MAX_MESSAGES).map(message => ({
    role: message?.role === 'assistant' ? 'assistant' : 'user',
    content: String(message?.content ?? '').slice(0, MAX_CHARS).trim(),
  })).filter(message => message.content);
  return messages.length && messages.at(-1).role === 'user' ? messages : null;
}

export async function handleChat(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin');
  const corsOrigin = origin && allowedOrigins(request, env).has(origin) ? origin : null;
  if (request.method === 'OPTIONS') return respond(null, corsOrigin ? 204 : 403, corsOrigin);
  if (request.method !== 'POST') return respond({error: 'Use POST.'}, 405, corsOrigin);
  if (!corsOrigin) return respond({error: 'This assistant only answers on the Power Gym website.'}, 403, null);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return respond({error: 'Use application/json.'}, 415, corsOrigin);
  if (!env.OPENAI_API_KEY) return respond({error: 'The assistant is not configured.', fallback: true}, 503, corsOrigin);

  const visitor = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'anonymous';
  if (rateLimited(visitor)) return respond({error: 'Too many messages. Please wait a minute or message us on WhatsApp.', fallback: true}, 429, corsOrigin);

  const raw = await request.text();
  if (raw.length > 24000) return respond({error: 'Message too long.'}, 413, corsOrigin);
  let payload;
  try { payload = JSON.parse(raw); } catch { return respond({error: 'Invalid JSON.'}, 400, corsOrigin); }
  const messages = cleanMessages(payload?.messages);
  if (!messages) return respond({error: 'Send a question.'}, 400, corsOrigin);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const upstream = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {'Authorization': `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        model: env.OPENAI_MODEL || DEFAULT_MODEL,
        temperature: 0.4,
        max_tokens: 400,
        messages: [{role: 'system', content: SYSTEM_PROMPT}, ...messages],
      }),
    });
    if (!upstream.ok) return respond({error: 'The assistant is busy. Please try again or message us on WhatsApp.', fallback: true}, 502, corsOrigin);
    const data = await upstream.json();
    return respond({reply: guardReply(data?.choices?.[0]?.message?.content)}, 200, corsOrigin);
  } catch {
    return respond({error: 'The assistant is busy. Please try again or message us on WhatsApp.', fallback: true}, 504, corsOrigin);
  } finally {
    clearTimeout(timer);
  }
}
