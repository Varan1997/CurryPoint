export const API_BASE_URL = 'http://10.69.135.23:5000/api/v1'; // Local development
// For iOS simulator use: 'http://10.69.135.23:5000/api/v1'
// For physical device use your machine's local IP: 'http://192.168.x.x:5000/api/v1'
// For mobile hotspot: 'http://10.69.135.23:5000/api/v1'

export const DELIVERY_CHARGE = 0;
export const PARTNER_EARN_PER_ORDER = 7;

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
    emoji: 'ðŸ›',
    bg: ['#f97316', '#ea580c'],
  },
  {
    id: '2',
    title: 'Know What\nYou\'re Eating',
    subtitle: 'Clear Veg / Non-Veg labelling on every item. No surprises.',
    emoji: 'ðŸ¥—',
    bg: ['#10b981', '#059669'],
  },
  {
    id: '3',
    title: 'Real-Time\nTracking',
    subtitle: 'Follow your delivery on the map and talk to your delivery partner instantly.',
    emoji: 'ðŸ“',
    bg: ['#3b82f6', '#2563eb'],
  },
];
