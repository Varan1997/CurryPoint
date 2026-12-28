import axios from 'axios';
import { getItem, setItem, deleteItem } from '../utils/storage';
import { API_BASE_URL, STORAGE_KEYS } from '../constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  try {
    const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {}
  return config;
});

// Concurrent 401s must share ONE refresh. Backend rotates refresh tokens,
// so racing refreshes invalidate each other and log the partner out.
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

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config || {};
    const isNetworkError = !error.response;
    if (isNetworkError) {
      const base = original.baseURL || API_BASE_URL;
      error.message = `Cannot reach server at ${base}. Start backend and check API URL/network.`;
      return Promise.reject(error);
    }
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = refreshSession().finally(() => { refreshPromise = null; });
        }
        const accessToken = await refreshPromise;
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch (refreshError) {
        // Only clear the session for a definite auth failure; keep it on
        // network errors / server hiccups so the partner is not logged out.
        const status = refreshError?.response?.status;
        if (status === 400 || status === 401 || status === 403 || refreshError?.message === 'No refresh token') {
          await deleteItem(STORAGE_KEYS.ACCESS_TOKEN);
          await deleteItem(STORAGE_KEYS.REFRESH_TOKEN);
          await deleteItem(STORAGE_KEYS.PARTNER_DATA);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export const authAPI = {
  login:  (data) => api.post('/auth/partner/login', data),
  logout: (rt)   => api.post('/auth/logout', { refreshToken: rt }),
};

export const groupAPI = {
  listAvailable: () => api.get('/groups/available'),
  getActiveGroup: () => api.get('/groups/active-group'),
  claim:  (id)   => api.post(`/groups/${id}/claim`),
  get:    (id)   => api.get(`/groups/${id}`),
};

export const deliveryAPI = {
  getOrder:         (orderId)           => api.get(`/deliveries/${orderId}`),
  markDelivered:    (orderId, formData) => api.post(`/deliveries/${orderId}/deliver`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  submitReturn:     (data)              => api.post('/deliveries/return-request', data),
  confirmReturn:    (formData)          => api.post('/deliveries/return-confirm', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

export const partnerAPI = {
  getMe:               ()     => api.get('/partners/me'),
  respondAvailability: (data) => api.post('/partners/availability', data),
  getWallet:           ()     => api.get('/partners/wallet'),
  updateFcmToken:      (fcmToken) => api.patch('/partners/fcm-token', { fcmToken }),
};

export const callAPI = {
  initiate: (orderId) => api.post('/calls/initiate', { orderId }),
  end:      (id)      => api.post(`/calls/${id}/end`),
};

export const notificationAPI = {
  list:        ()   => api.get('/notifications'),
  unreadCount: ()   => api.get('/notifications/unread-count'),
  markRead:    (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: ()   => api.patch('/notifications/read-all'),
  remove:      (id) => api.delete(`/notifications/${id}`),
};
