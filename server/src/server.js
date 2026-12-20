require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');
const Booking = require('./models/Booking');
const SlotCapacity = require('./models/SlotCapacity');

const startServer = async () => {
  await connectDB();
  await Booking.syncIndexes();
  await SlotCapacity.syncIndexes();

  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => {
    console.log(`CampusSlot API listening on port ${port}`);
  });
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Server startup failed: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { startServer };
