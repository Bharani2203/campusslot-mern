const mongoose = require('mongoose');

const slotCapacitySchema = new mongoose.Schema({
  resourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  slot: { type: String, required: true },
  capacity: { type: Number, required: true, min: 1 },
  bookedCount: { type: Number, required: true, min: 0, default: 0 },
}, { timestamps: true });

slotCapacitySchema.index({ resourceId: 1, date: 1, slot: 1 }, { unique: true });

module.exports = mongoose.model('SlotCapacity', slotCapacitySchema);
