import api from './axios';

export const notificationApi = {
  getNotifications: async () => (await api.get('/notifications')).data,
  markAsRead: async (id) => (await api.patch(`/notifications/${id}/read`)).data,
};
