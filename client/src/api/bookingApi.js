import api from './axios';

export const bookingApi = {
  getAvailability: async (params) => (await api.get('/bookings/availability', { params })).data,
  createBooking: async (data) => (await api.post('/bookings', data)).data,
  getMyBookings: async () => (await api.get('/bookings/my')).data,
  getBookings: async (params) => (await api.get('/bookings', { params })).data,
  approveBooking: async (id, data) => (await api.patch(`/bookings/${id}/approve`, data)).data,
  rejectBooking: async (id, data) => (await api.patch(`/bookings/${id}/reject`, data)).data,
  cancelBooking: async (id) => (await api.patch(`/bookings/${id}/cancel`)).data,
};
