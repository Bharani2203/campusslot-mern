import api from './axios';

export const authApi = {
  register: async (data) => (await api.post('/auth/register', data)).data,
  login: async (data) => (await api.post('/auth/login', data)).data,
  me: async () => (await api.get('/auth/me')).data,
  getProfile: async () => (await api.get('/users/me')).data,
  updateProfile: async (data) => (await api.patch('/users/me', data)).data,
  updatePassword: async (data) => (await api.patch('/users/me/password', data)).data,
};
