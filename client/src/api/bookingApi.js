import api from './axios';

export const bookingApi = {
  getAvailability: async (params) => (await api.get('/bookings/availability', { params })).data,
  createBooking: async (data) => (await api.post('/bookings', data)).data,
  getMyBookings: async () => (await api.get('/bookings/my')).data,
  getBookings: async (params) => (await api.get('/bookings', { params })).data,
  approveBooking: async (id, data) => (await api.patch(`/bookings/${id}/approve`, data)).data,
  rejectBooking: async (id, data) => (await api.patch(`/bookings/${id}/reject`, data)).data,
  cancelBooking: async (id) => (await api.patch(`/bookings/${id}/cancel`)).data,
  generateUpcomingReminders: async () => (await api.get('/bookings/upcoming-reminders')).data,
  joinWaitlist: async (data) => (await api.post('/waitlist', data)).data,
  cancelWaitlist: async (id) => (await api.patch(`/waitlist/${id}/cancel`)).data,
  getVerificationCode: async (id) => (await api.get(`/bookings/${id}/qr`)).data,
  checkIn: async (verificationCode) => (await api.post('/bookings/check-in', { verificationCode })).data,
  checkOut: async (verificationCode) => (await api.post('/bookings/check-out', { verificationCode })).data,
  markNoShow: async (id) => (await api.post(`/bookings/${id}/no-show`)).data,
};
