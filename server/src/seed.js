require('dotenv').config();

const connectDB = require('./config/db');
const User = require('./models/User');
const Lab = require('./models/Lab');
const Equipment = require('./models/Equipment');
const Booking = require('./models/Booking');
const { hashPassword } = require('./utils/auth');

const upsertUser = async ({ name, email, password, role }) => {
  const passwordHash = await hashPassword(password);
  return User.findOneAndUpdate(
    { email },
    { $setOnInsert: { name, email, passwordHash, role } },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );
};

const runSeed = async () => {
  await connectDB();
  await Booking.syncIndexes();

  await Promise.all([
    upsertUser({ name: 'CampusSlot Admin', email: 'admin@campusslot.edu', password: 'Admin@123', role: 'admin' }),
    upsertUser({ name: 'Sample Student', email: 'student@campusslot.edu', password: 'Student@123', role: 'student' }),
  ]);

  const labRecords = [
    { name: 'AI Lab', location: 'Engineering Block, Room 201', capacity: 30, description: 'Artificial intelligence and machine learning laboratory.' },
    { name: 'Robotics Lab', location: 'Engineering Block, Room 105', capacity: 24, description: 'Robotics prototyping and automation laboratory.' },
    { name: 'Networking Lab', location: 'Technology Block, Room 310', capacity: 28, description: 'Computer networks and systems laboratory.' },
  ];
  const labs = {};
  for (const labData of labRecords) {
    labs[labData.name] = await Lab.findOneAndUpdate(
      { name: labData.name },
      { $setOnInsert: labData },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
  }

  const equipmentRecords = [
    { name: 'GPU Workstation', serialNo: 'CS-AI-001', labId: labs['AI Lab']._id, description: 'GPU workstation for model training.' },
    { name: 'AI Development Kit', serialNo: 'CS-AI-002', labId: labs['AI Lab']._id, description: 'Embedded AI development kit.' },
    { name: 'Robotic Arm', serialNo: 'CS-ROB-001', labId: labs['Robotics Lab']._id, description: 'Programmable six-axis robotic arm.' },
    { name: 'Network Analyzer', serialNo: 'CS-NET-001', labId: labs['Networking Lab']._id, description: 'Portable network protocol analyzer.' },
  ];
  for (const equipmentData of equipmentRecords) {
    await Equipment.findOneAndUpdate(
      { serialNo: equipmentData.serialNo },
      { $setOnInsert: equipmentData },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
  }

  console.log('CampusSlot seed data is ready');
};

runSeed()
  .catch((error) => {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
