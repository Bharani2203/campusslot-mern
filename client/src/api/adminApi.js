import api from './axios';

export const adminApi = {
  getActivityLogs: async (params) => (await api.get('/admin/activity-logs', { params })).data,
  exportBookingsCsv: async () => (await api.get('/admin/reports/bookings.csv', { responseType: 'blob' })).data,
};
