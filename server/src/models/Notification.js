const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        'booking_created',
        'booking_approved',
        'booking_rejected',
        'booking_cancelled',
        'waitlist_available',
        'booking_reminder',
      ],
      required: true,
    },
    isRead: { type: Boolean, default: false },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  },
  { timestamps: true }
);

notificationSchema.index(
  { userId: 1, type: 1, bookingId: 1 },
  { unique: true, partialFilterExpression: { type: 'booking_reminder', bookingId: { $type: 'objectId' } } }
);

module.exports = mongoose.model('Notification', notificationSchema);
