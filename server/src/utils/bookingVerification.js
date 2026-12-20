const jwt = require('jsonwebtoken');

const getSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured');
  return process.env.JWT_SECRET;
};

const createVerificationCode = (booking) => {
  const endTime = booking.slot.split('-')[1];
  const end = new Date(`${booking.date}T${endTime}:00.000Z`).getTime();
  const expiresIn = Math.max(60, Math.ceil((end + 24 * 60 * 60 * 1000 - Date.now()) / 1000));
  return jwt.sign({ bookingId: booking._id.toString(), purpose: 'booking-verification' }, getSecret(), { expiresIn });
};

const verifyCode = (code) => {
  const payload = jwt.verify(code, getSecret());
  if (payload.purpose !== 'booking-verification' || !payload.bookingId) throw new Error('Invalid booking verification code');
  return payload;
};

module.exports = { createVerificationCode, verifyCode };
