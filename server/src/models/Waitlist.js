const mongoose = require('mongoose');
const { FIXED_TIME_SLOTS } = require('../utils/constants');

const waitlistSchema = new mongoose.Schema({
  resourceType: { type: String, enum: ['Lab', 'Equipment'], required: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, refPath: 'resourceType', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  slot: { type: String, enum: FIXED_TIME_SLOTS, required: true },
  status: { type: String, enum: ['waiting', 'notified', 'fulfilled', 'cancelled'], default: 'waiting', required: true },
}, { timestamps: true });

waitlistSchema.index(
  { resourceType: 1, resourceId: 1, date: 1, slot: 1, userId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['waiting', 'notified'] } } }
);
waitlistSchema.index({ resourceType: 1, resourceId: 1, date: 1, slot: 1, status: 1, createdAt: 1 });

module.exports = mongoose.model('Waitlist', waitlistSchema);
