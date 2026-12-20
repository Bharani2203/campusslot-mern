require('dotenv').config();
const connectDB = require('./config/db');
const Booking = require('./models/Booking');
const { createVerificationCredentials } = require('./utils/bookingVerification');

const migrate = async () => {
  await connectDB();
  const allBookings = await Booking.find({}).select('+verificationCode +verificationToken').sort({ _id: 1 });
  const bookings = allBookings.filter((booking) => booking.status === 'approved');
  const usedCodes = new Set(allBookings.map((booking) => booking.verificationCode).filter((code) => /^[A-Z0-9]{6}$/.test(code || '')));
  let updated = 0;

  for (const booking of bookings) {
    if (/^[A-Z0-9]{6}$/.test(booking.verificationCode || '') && booking.verificationToken) continue;
    let credentials;
    do { credentials = createVerificationCredentials(booking); } while (usedCodes.has(credentials.code));
    usedCodes.add(credentials.code);
    await Booking.updateOne(
      { _id: booking._id, status: 'approved' },
      { $set: { verificationCode: credentials.code, verificationToken: credentials.token } }
    );
    updated += 1;
  }

  await Booking.syncIndexes();
  console.log(`Backfilled verification credentials for ${updated} approved bookings`);
};

migrate()
  .catch((error) => {
    console.error(`Verification code migration failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
