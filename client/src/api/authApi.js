import api from './axios';

export const authApi = {
  register: async (data) => (await api.post('/auth/register', data)).data,
  login: async (data) => (await api.post('/auth/login', data)).data,
  me: async () => (await api.get('/auth/me')).data,
};
