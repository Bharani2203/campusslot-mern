const mongoose = require('mongoose');
const { BOOKING_STATUSES, FIXED_TIME_SLOTS } = require('../utils/constants');

const bookingSchema = new mongoose.Schema(
  {
    resourceType: { type: String, enum: ['Lab', 'Equipment'], required: true },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'resourceType',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    slot: { type: String, enum: FIXED_TIME_SLOTS, required: true },
    purpose: { type: String, required: true, trim: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending' },
    adminNote: { type: String, default: '', trim: true },
    verificationCode: { type: String, match: /^[A-Z0-9]{6}$/, select: false },
    verificationToken: { type: String, select: false },
    checkedInAt: { type: Date, default: null },
    checkedOutAt: { type: Date, default: null },
    noShow: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

bookingSchema.index({ verificationCode: 1 }, { unique: true, sparse: true });

bookingSchema.index(
  { resourceId: 1, date: 1, slot: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'approved'] } },
  }
);

module.exports = mongoose.model('Booking', bookingSchema);
