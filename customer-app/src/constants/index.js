export const API_BASE_URL = 'https://currypoint.onrender.com/api/v1'; // Live backend
// Local development (PC IP): 'http://10.69.135.23:5000/api/v1'
// iOS simulator: 'http://localhost:5000/api/v1'
// Physical device: 'http://192.168.x.x:5000/api/v1'

export const DELIVERY_CHARGE = 0;
export const PARTNER_EARN_PER_ORDER = 7;

export const SUPPORT = {
  name: 'Curry4U Support',
  phone: '+919000000000',      // TODO: replace with real support number
  whatsapp: '919000000000',    // digits only, country code included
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
    title: 'Fresh Dinner\nDelivered Daily',
    subtitle: 'Hot, home-style meals delivered to your hostel or PG every evening.',
    emoji: '???',
    bg: ['#DC2626', '#B91C1C'],
  },
  {
    id: '2',
    title: 'Simple &\nTransparent',
    subtitle: 'Clear menu, easy ordering, and one clean experience from cart to delivery.',
    emoji: '?',
    bg: ['#1F2937', '#111827'],
  },
  {
    id: '3',
    title: 'Track Your\nOrder Live',
    subtitle: 'Follow your delivery and stay updated until it reaches your door.',
    emoji: '??',
    bg: ['#DC2626', '#1F2937'],
  },
];
