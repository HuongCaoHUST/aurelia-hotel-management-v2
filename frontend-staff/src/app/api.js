import {
  createAuthApi,
  createAuthService,
  createHttpClient,
  createWebStorage,
} from '@aurelia/shared';
import { appConfig } from './config.js';

const storage = createWebStorage();
const http = createHttpClient({
  baseUrl: appConfig.apiBaseUrl,
  getAccessToken: () => storage.getAccessToken(),
});

export const authApi = createAuthApi(http);
export const authService = createAuthService({ api: authApi, storage });
export const staffApi = {
  list: () => http.get('/auth/staff?size=200').then((data) => data?.items || []),
  page: (params) => http.get(`/auth/staff${toQuery(params)}`),
  create: (data) => http.post('/auth/staff', data),
  update: (id, data) => http.put(`/auth/staff/${id}`, data),
  delete: (id) => http.delete(`/auth/staff/${id}`),
  uploadAvatar: (id, file) => {
    const data = new FormData();
    data.set('file', file);
    return http.post(`/auth/staff/${id}/avatar`, data);
  },
  avatar: (id) => http.getBlob(`/auth/staff/${id}/avatar`),
};
export const roomTypeApi = {
  list: () => http.get('/room-types'),
  create: (data) => http.post('/room-types', data),
  update: (id, data) => http.put(`/room-types/${id}`, data),
  delete: (id) => http.delete(`/room-types/${id}`),
};
export const roomApi = {
  list: (params) => http.get(`/rooms${toQuery(params)}`),
  create: (data) => http.post('/rooms', data),
  bulkCreate: (data) => http.post('/rooms/bulk', data),
  update: (id, data) => http.put(`/rooms/${id}`, data),
  updateStatus: (id, status) => http.put(`/rooms/${id}/status`, { status }),
  delete: (id) => http.delete(`/rooms/${id}`),
  image: (roomId, photoId) => http.getBlob(`/rooms/${roomId}/images/${photoId}`),
  addImages: (id, data) => http.post(`/rooms/${id}/images`, data),
  deleteImage: (id, photoId) => http.delete(`/rooms/${id}/images/${photoId}`),
};
export const amenityApi = {
  groups: () => http.get('/amenities/groups'),
  createGroup: (data) => http.post('/amenities/groups', data),
  updateGroup: (id, data) => http.put(`/amenities/groups/${id}`, data),
  deleteGroup: (id) => http.delete(`/amenities/groups/${id}`),
  list: () => http.get('/amenities'),
  create: (data) => http.post('/amenities', data),
  update: (id, data) => http.put(`/amenities/${id}`, data),
  delete: (id) => http.delete(`/amenities/${id}`),
  seedDefaults: () => http.post('/amenities/seed-defaults', {}),
};
export const accessApi = {
  roles: () => http.get('/roles'),
  permissions: () => http.get('/permissions'),
  createRole: (data) => http.post('/roles', data),
  updateRole: (id, data) => http.put(`/roles/${id}`, data),
  deleteRole: (id) => http.delete(`/roles/${id}`),
  replaceRolePermissions: (roleId, permissionIds) => http.put(`/roles/${roleId}/permissions`, { permissionIds }),
};

export const dashboardApi = {
  summary: () => http.get('/dashboard/summary'),
};

export const notificationApi = {
  list: () => http.get('/notifications'),
  markRead: (id) => http.put(`/notifications/${id}/read`, {}),
  markAllRead: () => http.put('/notifications/read-all', {}),
};

export const housekeepingApi = {
  tasks: (params) => http.get(`/housekeeping/tasks${toQuery(params)}`),
  options: () => http.get('/housekeeping/options'),
  create: (data) => http.post('/housekeeping/tasks', data),
  update: (id, data) => http.put(`/housekeeping/tasks/${id}`, data),
  updateStatus: (id, status) => http.put(`/housekeeping/tasks/${id}/status`, { status }),
  delete: (id) => http.delete(`/housekeeping/tasks/${id}`),
};

export const auditApi = {
  list: (params) => http.get(`/audit-logs${toQuery(params)}`),
  page: (params) => http.get(`/audit-logs${toQuery(params)}`),
};

export const guestApi = {
  list: (q) => http.get(`/guests${toQuery({ q, size: 200 })}`).then((data) => data?.items || []),
  page: (params) => http.get(`/guests${toQuery(params)}`),
  get: (id) => http.get(`/guests/${id}`),
  create: (data) => http.post('/guests', data),
  update: (id, data) => http.put(`/guests/${id}`, data),
  delete: (id) => http.delete(`/guests/${id}`),
};

export const reservationApi = {
  list: (params) => http.get(`/reservations${toQuery(params)}`),
  get: (id) => http.get(`/reservations/${id}`),
  availability: (params) => http.get(`/reservations/availability${toQuery(params)}`),
  create: (data) => http.post('/reservations', data),
  update: (id, data) => http.put(`/reservations/${id}`, data),
  confirm: (id) => http.post(`/reservations/${id}/confirm`),
  checkInOptions: (id) => http.get(`/reservations/${id}/check-in-options`),
  checkIn: (id, data) => http.post(`/reservations/${id}/check-in`, data),
  checkOut: (id) => http.post(`/reservations/${id}/check-out`),
  cancel: (id) => http.post(`/reservations/${id}/cancel`),
};

export const paymentApi = {
  list: (params) => http.get(`/payments${toQuery({ ...params, size: 200 })}`).then((data) => data?.items || []),
  page: (params) => http.get(`/payments${toQuery(params)}`),
  summary: () => http.get('/payments/summary'),
  byReservation: (reservationId) => http.get(`/payments/reservation/${reservationId}`),
  create: (data) => http.post('/payments', data),
  refund: (id) => http.post(`/payments/${id}/refund`),
  markPaid: (id) => http.post(`/payments/${id}/mark-paid`),
};

export const settingsApi = {
  getEmail: () => http.get('/settings/email'),
  updateEmail: (data) => http.put('/settings/email', data),
  testEmail: (recipient) => http.post('/settings/email/test', { recipient }),
  getMobileLink: () => http.get('/settings/mobile-link'),
};

export const chatApi = {
  list: () => http.get('/chat/conversations'),
  get: (id) => http.get(`/chat/conversations/${id}`),
  reply: (id, body) => http.post(`/chat/conversations/${id}/messages`, { body }),
  uploadImage: (id, file) => {
    const data = new FormData();
    data.append('file', file);
    return http.post(`/chat/conversations/${id}/images`, data);
  },
};

function toQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

export { http };
