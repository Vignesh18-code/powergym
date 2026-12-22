// Single source of truth for the Power Gym assistant: read by the server prompt
// (server/chat.js) and by the built-in answers used when the AI is unavailable.
// Update facts here; never add prices (price questions go to WhatsApp).

export const WHATSAPP_NUMBER = '971566694915';            // 056 669 4915
export const WHATSAPP_DISPLAY = '+971 56 669 4915';
export const CALL_NUMBER = '+971 56 663 1355';
export const CALL_LINK = 'tel:+971566631355';
export const EMAIL = 'info@powergymuae.com';
export const MAPS_LINK = 'https://www.google.com/maps/search/?api=1&query=Power+Gym+Al+Kifaf+Building+Al+Karama+Dubai';

export const whatsappLink = (text = 'Hi Power Gym! I have a question.') =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

export const SOCIAL = {
  instagram: 'https://www.instagram.com/drjaisonspowergym/',
  instagramHandle: '@drjaisonspowergym',
  facebook: 'https://www.facebook.com/PowerGymUAE/',
  youtube: 'https://www.youtube.com/@DoctorJaisons',
};

export const GYM = {
  name: 'Power Gym (Dr Jaison\'s Power Gym)',
  address: 'Al Kifaf Building, Block A, Al Karama, Dubai, United Arab Emirates',
  landmark: 'Near BurJuman Metro Exit 2',
  hours: 'Open 24 hours a day, 7 days a week (24/7), including weekends and public holidays unless announced',
  size: '10,000 sq ft gym floor',
  experience: 'Certified coaches and high-energy group fitness classes in the heart of Al Karama',
  equipment: 'world-class Hoist strength machines, free weights, cardio stations, and a functional training zone with kettlebells, TRX and battle ropes',
  founder: 'Dr Jaison Paulson (lifestyle and fitness)',
  trainers: ['Nithin (fitness trainer)', 'Bijesh (fitness trainer)', 'Raj (fitness trainer)'],
  programs: ['Cardio', 'HIIT', 'Aerobics', 'Boxing', 'Personal training', 'Rehabilitation training', 'Zumba', 'Group classes',
    'Muscle building', 'Functional training', 'Weight loss training', 'Body stretching', 'Nutrition coaching'],
  memberships: ['Gym access (strength and cardio equipment, free weights and training space)', 'Coaching (personal training and guidance on exercise technique)', 'Monthly and yearly options'],
};

// Starter class schedule shown on the website (the gym may change it; confirm on WhatsApp).
export const SCHEDULE = [
  'Gym floor and cardio: open 24/7, every day',
  'HIIT: Mon, Wed, Fri 7:00 AM; Sat 9:00 AM',
  'Aerobics: Tue, Thu 7:00 AM; Sat 10:00 AM',
  'Boxing: Mon, Wed, Fri 7:00 PM',
  'Zumba: Tue, Thu 7:00 PM; Sun 6:00 PM',
  'Group classes (HIIT, Aerobics, Boxing, Zumba): at least one every day',
  'Personal training: by appointment, every day',
  'Rehabilitation training: by appointment, Mon to Sat',
];

export const QUICK_QUESTIONS = [
  'Are you open 24/7?',
  'Where is the gym?',
  'What classes do you have?',
  'Personal training',
  'Membership & prices',
  'Instagram & socials',
];
