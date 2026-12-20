const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const getSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured');
  return process.env.JWT_SECRET;
};

const createVerificationCredentials = (booking) => {
  const endTime = booking.slot.split('-')[1];
  const end = new Date(`${booking.date}T${endTime}:00.000Z`).getTime();
  const expiresIn = Math.max(60, Math.ceil((end + 24 * 60 * 60 * 1000 - Date.now()) / 1000));
  const code = Array.from({ length: 6 }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('');
  const token = createVerificationToken(booking, expiresIn);
  return { code, token, expiresAt: new Date(Date.now() + expiresIn * 1000) };
};

const createVerificationToken = (booking, expiresIn) => {
  let tokenLifetime = expiresIn;
  if (tokenLifetime === undefined) {
    const endTime = booking.slot.split('-')[1];
    const end = new Date(`${booking.date}T${endTime}:00.000Z`).getTime();
    tokenLifetime = Math.max(60, Math.ceil((end + 24 * 60 * 60 * 1000 - Date.now()) / 1000));
  }
  return jwt.sign({ bookingId: booking._id.toString(), purpose: 'booking-verification' }, getSecret(), { expiresIn: tokenLifetime });
};

const verifyToken = (token) => {
  const payload = jwt.verify(token, getSecret());
  if (payload.purpose !== 'booking-verification' || !payload.bookingId) throw new Error('Invalid booking verification code');
  return payload;
};

module.exports = { createVerificationCredentials, createVerificationToken, verifyToken };
