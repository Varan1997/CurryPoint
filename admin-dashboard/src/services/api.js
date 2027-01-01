import axios from 'axios';

// Live backend
const baseURL = 'https://currypoint.onrender.com/api/v1';
   
const api = axios.create({
  baseURL,
  timeout: 15000,
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('adminToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh or redirect on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminRefresh');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/admin/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
};

// Business Units
export const buAPI = {
  list: () => api.get('/business-units'),
  create: (data) => api.post('/business-units', data),
  update: (id, data) => api.put(`/business-units/${id}`, data),
  toggle: (id) => api.patch(`/business-units/${id}/toggle`),
};

// Service Areas
export const serviceAreaAPI = {
  list: () => api.get('/service-areas'),
  create: (data) => api.post('/service-areas', data),
  update: (id, data) => api.put(`/service-areas/${id}`, data),
  remove: (id) => api.delete(`/service-areas/${id}`),
  boundary: (businessUnitId, lat, lng) => api.get('/service-areas/boundary', {
    params: businessUnitId ? { businessUnitId } : { lat, lng },
    headers: { 'Cache-Control': 'no-cache' },
    timeout: 30000,
  }),
  search: (q) => api.get('/service-areas/search', {
    params: { q },
    headers: { 'Cache-Control': 'no-cache' },
    timeout: 20000,
  }),
  hostels: (lat, lng, radius = 1500) => api.get('/service-areas/hostels', {
    params: { lat, lng, radius },
    headers: { 'Cache-Control': 'no-cache' },
    timeout: 30000,
  }),
};

// Food Points
export const foodPointAPI = {
  list: () => api.get('/food-points'),
  create: (data) => api.post('/food-points', data),
  update: (id, data) => api.put(`/food-points/${id}`, data),
};

// Partners
export const partnerAPI = {
  list: () => api.get('/partners'),
  create: (data) => api.post('/partners', data),
  update: (id, data) => api.put(`/partners/${id}`, data),
  deactivate: (id) => api.patch(`/partners/${id}/deactivate`),
  availabilityReport: (scheduleId) => api.get(`/partners/availability-report?scheduleId=${scheduleId}`),
};

// Menus
export const menuAPI = {
  list: (params) => api.get('/menus', { params }),
  get: (menuId) => api.get(`/menus/${menuId}`),
  create: (data) => api.post('/menus', data),
  addItem: (menuId, data) => api.post(`/menus/${menuId}/items`, data),
  updateItem: (menuId, itemId, data) => api.put(`/menus/${menuId}/items/${itemId}`, data),
  deleteItem: (menuId, itemId) => api.delete(`/menus/${menuId}/items/${itemId}`),
  publish: (menuId) => api.post(`/menus/${menuId}/publish`),
  deleteMenu: (menuId, password) => api.delete(`/menus/${menuId}`, { data: { password: String(password || '') } }),
};

// Schedules
export const scheduleAPI = {
  list: () => api.get('/schedules'),
  create: (data) => api.post('/schedules', data),
  update: (id, data) => api.put(`/schedules/${id}`, data),
  publish: (id) => api.post(`/schedules/${id}/publish`),
  close: (id) => api.put(`/schedules/${id}/close`),
};

// Orders
export const orderAPI = {
  list: (params) => api.get('/orders', { params }),
  get: (id) => api.get(`/orders/${id}`),
};

// Payments
export const paymentAPI = {
  list: (params) => api.get('/payments', { params }),
};

// Groups
export const groupAPI = {
  listAll: (params) => api.get('/groups/all', { params }),
  get: (id) => api.get(`/groups/${id}`),
};

// Deliveries
export const deliveryAPI = {
  list: (params) => api.get('/deliveries', { params }),
  report: (params) => api.get('/deliveries/report', { params }),
};

// Reports
export const reportAPI = {
  orders: (params) => api.get('/reports/orders', { params }),
  revenue: (params) => api.get('/reports/revenue', { params }),
  expenses: (params) => api.get('/reports/expenses', { params }),
  profitLoss: (params) => api.get('/reports/profit-loss', { params }),
  partners: (params) => api.get('/reports/partners', { params }),
  payments: (params) => api.get('/reports/payments', { params }),
  addExpense: (data) => api.post('/reports/expenses', data),
};

// Notifications
export const notificationAPI = {
  list: () => api.get('/notifications'),
  broadcast: (data) => api.post('/notifications/broadcast', data),
};

// Settings
export const settingsAPI = {
  getPartnerEarning: () => api.get('/settings/partner-earning'),
  updatePartnerEarning: (amount) => api.put('/settings/partner-earning', { amount }),
};

