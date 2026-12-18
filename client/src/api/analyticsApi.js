import api from './axios';

export const analyticsApi = {
  getSummary: async (params) => (await api.get('/analytics/summary', { params })).data,
};
