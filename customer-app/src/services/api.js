import axios from 'axios';
import { getItem, setItem, deleteItem } from '../utils/storage';
import { API_BASE_URL, STORAGE_KEYS } from '../constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Registered by the app shell so a failed refresh also clears Redux auth state.
let sessionExpiredHandler = () => {};
export const setSessionExpiredHandler = (fn) => { sessionExpiredHandler = fn || (() => {}); };

// Concurrent 401s (notification poll + API calls) must share ONE refresh.
// Backend rotates the refresh token, so racing refreshes would invalidate each
// other and log the user out mid-checkout.
let refreshPromise = null;

const refreshSession = async () => {
  const refresh = await getItem(STORAGE_KEYS.REFRESH_TOKEN);
  if (!refresh) throw new Error('No refresh token');
  const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken: refresh });
  const { accessToken, refreshToken: newRefresh } = res.data.data;
  await setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  await setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefresh);
  return accessToken;
};

// Attach token
api.interceptors.request.use(async (config) => {
  const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = refreshSession().finally(() => { refreshPromise = null; });
        }
        const accessToken = await refreshPromise;
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch (refreshError) {
        // Only clear the session for a definite auth failure. Network errors and
        // server hiccups (Render cold starts) must not log the user out.
        const status = refreshError?.response?.status;
        if (status === 400 || status === 401 || status === 403 || refreshError?.message === 'No refresh token') {
          await deleteItem(STORAGE_KEYS.ACCESS_TOKEN);
          await deleteItem(STORAGE_KEYS.REFRESH_TOKEN);
          await deleteItem(STORAGE_KEYS.CUSTOMER_DATA);
          sessionExpiredHandler();
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export const authAPI = {
  sendOTP:   (mobile) => api.post('/auth/customer/send-otp', { mobile }),
  verifyOTP: (data)   => api.post('/auth/customer/verify-otp', data),
  logout:    (rt)     => api.post('/auth/logout', { refreshToken: rt }),
};

export const menuAPI = {
  getToday: (businessUnit) => api.get('/menus/today', {
    params: { businessUnit },
    headers: { 'Cache-Control': 'no-cache' },
  }),
};

export const scheduleAPI = {
  getToday: (businessUnit) => api.get('/schedules/today', {
    params: { businessUnit },
    headers: { 'Cache-Control': 'no-cache' },
  }),
  list: (businessUnit) => api.get('/schedules/active', {
    params: { businessUnit },
    headers: { 'Cache-Control': 'no-cache' },
  }),
};

export const orderAPI = {
  create:  (data)  => api.post('/orders', data),
  update:  (id, data) => api.patch(`/orders/${id}`, data),
  cancel:  (id)    => api.post(`/orders/${id}/cancel`),
  confirmReceived: (id) => api.post(`/orders/${id}/confirm-received`),
  myOrders: ()     => api.get('/orders/my'),
  get:     (id)    => api.get(`/orders/${id}`),
};

export const paymentAPI = {
  createOrder: (data) => api.post('/payments/create', data),
  verify:      (data) => api.post('/payments/verify', data),
};

export const serviceAreaAPI = {
  checkEligibility: (latitude, longitude) =>
    api.post('/service-areas/check-eligibility', { latitude, longitude }),
};

export const notificationAPI = {
  list:        ()   => api.get('/notifications'),
  unreadCount: ()   => api.get('/notifications/unread-count'),
  markRead:    (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: ()   => api.patch('/notifications/read-all'),
  remove:      (id) => api.delete(`/notifications/${id}`),
};

export const callAPI = {
  end: (id) => api.post(`/calls/${id}/end`),
};

export const customerAPI = {
  getMe: () => api.get('/customers/me'),
  updateLocation: (data) => api.patch('/customers/me/location', data),
  addAddress: (data) => api.post('/customers/me/addresses', data),
  setDefaultAddress: (id) => api.patch(`/customers/me/addresses/${id}/default`),
  deleteAddress: (id) => api.delete(`/customers/me/addresses/${id}`),
  updatePushToken: (data) => api.patch('/customers/fcm-token', data),
};

export const deliveryAPI = {
  getOrder: (orderId) => api.get(`/deliveries/${orderId}`),
  markDelivered: (orderId, formData) => api.post(`/deliveries/${orderId}/mark-delivered`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  report: (params) => api.get('/deliveries/report', { params }),
};
