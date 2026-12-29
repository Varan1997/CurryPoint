export const API_BASE_URL = 'https://currypoint.onrender.com/api/v1'; // Live backend
// Local development (PC IP): 'http://10.69.135.23:5000/api/v1'
// iOS simulator: 'http://localhost:5000/api/v1'
// Physical device: 'http://192.168.x.x:5000/api/v1'

export const DELIVERY_CHARGE = 0;
export const PARTNER_EARN_PER_ORDER = 7;

export const SUPPORT = {
  name: 'Curry4U Support',
  phone: '+919390562668',
  whatsapp: '919390562668',    // digits only, country code included
  email: 'support@curry4u.in',
  hours: 'Daily, 9:00 AM - 9:00 PM',
};

export const ORDER_STATUS = {
  PENDING_PAYMENT:  'pending_payment',
  CONFIRMED:        'confirmed',
  GROUPED:          'grouped',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DELIVERED:        'delivered',
  RETURNED:         'returned',
};

export const STORAGE_KEYS = {
  ACCESS_TOKEN:  'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER_DATA:     'userData',
  CUSTOMER_DATA: 'customerData',
};

export const ONBOARDING_SLIDES = [
  {
    id: '1',
    title: 'Ghar Jaisa\nGarma Garam',
    subtitle: 'Homestyle curries cooked fresh every evening and delivered hot to your door.',
    emoji: '🍛',
    tag: 'Fresh & Hot',
    bg: ['#DC2626', '#991B1B'],
  },
  {
    id: '2',
    title: 'Order in\nSeconds',
    subtitle: 'Pick your favourites, pay securely, and relax — we handle the rest.',
    emoji: '✨',
    tag: 'Simple Ordering',
    bg: ['#1F2937', '#111827'],
  },
  {
    id: '3',
    title: 'Track Live,\nEat Happy',
    subtitle: 'See your delivery partner on the map and know exactly when dinner arrives.',
    emoji: '🛵',
    tag: 'Live Tracking',
    bg: ['#B91C1C', '#1F2937'],
  },
];
