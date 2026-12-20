const mongoose = require('mongoose');
const { FIXED_TIME_SLOTS } = require('../utils/constants');

const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, default: '', trim: true, index: true },
    totalQuantity: { type: Number, default: 1, min: 1, validate: Number.isInteger },
    availableQuantity: { type: Number, default: 1, min: 1, validate: Number.isInteger },
    serialNo: { type: String, required: true, unique: true, trim: true },
    labId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lab',
      required: true,
    },
    description: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['available', 'maintenance'],
      default: 'available',
    },
    maintenanceStart: { type: Date },
    maintenanceEnd: { type: Date },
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

module.exports = mongoose.model('Equipment', equipmentSchema);
