import api from './axios';

export const resourceApi = {
  getLabs: async (params) => (await api.get('/labs', { params })).data,
  getLab: async (id) => (await api.get(`/labs/${id}`)).data,
  getLabSchedule: async (id, date) => (await api.get(`/labs/${id}/schedule`, { params: { date } })).data,
  createLab: async (data) => (await api.post('/labs', data)).data,
  updateLab: async (id, data) => (await api.put(`/labs/${id}`, data)).data,
  deleteLab: (id) => api.delete(`/labs/${id}`),
  patchLabMaintenance: async (id, data) => (await api.patch(`/labs/${id}/maintenance`, data)).data,
  getEquipment: async (params) => (await api.get('/equipment', { params })).data,
  createEquipment: async (data) => (await api.post('/equipment', data)).data,
  updateEquipment: async (id, data) => (await api.put(`/equipment/${id}`, data)).data,
  deleteEquipment: (id) => api.delete(`/equipment/${id}`),
  patchEquipmentMaintenance: async (id, data) => (await api.patch(`/equipment/${id}/maintenance`, data)).data,
};
