const mongoose = require('mongoose');
const { FIXED_TIME_SLOTS } = require('../utils/constants');

const labSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, default: '', trim: true, index: true },
    location: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    description: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['available', 'maintenance'],
      default: 'available',
    },
    maintenanceNote: { type: String, default: '', trim: true },
    maintenanceBlocks: [
      {
        date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
        slots: [{ type: String, enum: FIXED_TIME_SLOTS }],
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lab', labSchema);
