const FIXED_TIME_SLOTS = [
  '09:00-10:00',
  '10:00-11:00',
  '11:00-12:00',
  '13:00-14:00',
  '14:00-15:00',
  '15:00-16:00',
  '16:00-17:00',
];

const ROLES = ['student', 'admin', 'lab_staff'];

const BOOKING_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'completed',
];

module.exports = { FIXED_TIME_SLOTS, ROLES, BOOKING_STATUSES };
