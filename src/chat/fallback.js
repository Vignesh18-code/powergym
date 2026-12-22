// Built-in answers for when the AI service is unreachable (for example on the static
// GitHub Pages copy). Prices are never answered here either: they go to WhatsApp.
import {GYM, SCHEDULE, SOCIAL, WHATSAPP_DISPLAY, CALL_NUMBER, EMAIL, MAPS_LINK, whatsappLink} from './gymFacts.js';

const PRICE_LINK = whatsappLink('Hi Power Gym! I would like to know about membership and prices.');

const INTENTS = [
  {
    test: /price|cost|fee|rate|charge|how much|offer|discount|deal|package|plan|membership|join|sign ?up|register|payment|monthly|yearly|annual|aed|dirham|سعر|اسعار|كم|اشتراك|عضوية/i,
    reply: () => `Our team shares the latest **membership prices and offers** on WhatsApp, so you always get the current deal. Message us at **${WHATSAPP_DISPLAY}**: ${PRICE_LINK}`,
    whatsapp: true,
  },
  {
    test: /class|schedule|timetable|zumba|hiit|aerobic|boxing|cardio|group|session|workout|yoga|kickbox|حصص|جدول|زومبا|ملاكمة/i,
    reply: () => `Our programs: **${GYM.programs.slice(0, 8).join(', ')}**.\n${SCHEDULE.map(line => `- ${line}`).join('\n')}\nTimes can change, so confirm on WhatsApp: ${whatsappLink('Hi Power Gym! Can you share the class schedule?')}`,
  },
  {
    test: /open|hour|timing|time|close|24\s*\/?\s*7|24 hours|night|morning|weekend|holiday|friday|sunday|ramadan|دوام|ساعات|مفتوح/i,
    reply: () => `Yes! Power Gym is **open 24/7**, every day of the week. Train whenever it suits you. Class times are on the timetable, and the team can confirm any timing on WhatsApp: ${whatsappLink()}`,
  },
  {
    test: /where|location|address|direction|map|reach|find|metro|karama|kifaf|burjuman|parking|park|near|عنوان|موقع|وين|فين|مترو/i,
    reply: () => `We're at **${GYM.address}**. ${GYM.landmark}.\nOpen in Google Maps: ${MAPS_LINK}\nFor parking or directions, message us on WhatsApp: ${whatsappLink('Hi Power Gym! Can you share directions to the gym?')}`,
  },
  {
    test: /personal|trainer|coach|pt\b|one.?on.?one|nithin|bijesh|raj\b|jaison|مدرب|تدريب شخصي/i,
    reply: () => `**Personal training** is available every day by appointment with our certified trainers (${GYM.trainers.map(name => name.split(' ')[0]).join(', ')}), led by ${GYM.founder.split(' (')[0]}. Book a session on WhatsApp: ${whatsappLink('Hi Power Gym! I would like to book personal training.')}`,
  },
  {
    test: /rehab|injur|pain|physio|recover|back|knee|shoulder|surgery|إصابة|ألم/i,
    reply: () => `We offer **rehabilitation training** by appointment (Mon to Sat) to help you rebuild strength safely. For pain or injuries, please also check with your doctor. Our team can guide you on WhatsApp: ${whatsappLink('Hi Power Gym! I would like to ask about rehabilitation training.')}`,
  },
  {
    test: /equipment|machine|hoist|weights?|dumbbell|treadmill|facility|facilities|size|space|big|trx|kettlebell|معدات|أجهزة/i,
    reply: () => `Power Gym has a **${GYM.size}** with ${GYM.equipment}, plus certified coaches to guide you.`,
  },
  {
    test: /instagram|insta|facebook|youtube|social|reel|follow|tiktok|website|انستقرام|فيسبوك/i,
    reply: () => `Follow us for workouts and updates:\n- Instagram ${SOCIAL.instagramHandle}: ${SOCIAL.instagram}\n- Facebook: ${SOCIAL.facebook}\n- YouTube: ${SOCIAL.youtube}`,
  },
  {
    test: /contact|phone|call|number|whats ?app|email|mail|talk|speak|human|staff|team|رقم|اتصال|واتساب/i,
    reply: () => `You can reach Power Gym on **WhatsApp ${WHATSAPP_DISPLAY}** (${whatsappLink()}), call **${CALL_NUMBER}**, or email **${EMAIL}**.`,
    whatsapp: true,
  },
  {
    test: /bmi|weight loss|lose weight|fat|muscle|bulk|diet|nutrition|protein|gain|tone|وزن|رجيم/i,
    reply: () => `We help with **weight management, muscle building and nutrition coaching**. Try the BMI calculator on this page, then message our team for a plan that fits your goal: ${whatsappLink('Hi Power Gym! I would like help with my fitness goal.')}`,
  },
  {
    test: /^(hi|hello|hey|hai|salam|assalam|marhaba|good (morning|evening|afternoon)|مرحبا|السلام)/i,
    reply: () => `Hi! 👋 I'm the Power Gym assistant. Ask me about our **24/7 hours, location, classes, personal training** or anything about the gym.`,
  },
  {
    test: /thank|thanks|thx|shukran|شكرا/i,
    reply: () => `You're welcome! See you at Power Gym. 💪 If you need anything else, I'm here, or message the team on WhatsApp: ${whatsappLink()}`,
  },
];

export function fallbackAnswer(question) {
  const text = String(question || '');
  const intent = INTENTS.find(item => item.test.test(text));
  if (intent) return {reply: intent.reply(), whatsapp: Boolean(intent.whatsapp)};
  return {
    reply: `I can help with Power Gym's **hours, location, classes, personal training, trainers, facilities and social media**. For anything else, our team will gladly help on WhatsApp ${WHATSAPP_DISPLAY}: ${whatsappLink()}`,
    whatsapp: true,
  };
}

export const isPriceQuestion = question => INTENTS[0].test.test(String(question || ''));
