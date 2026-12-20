const express = require('express');
const Booking = require('../models/Booking');
const Lab = require('../models/Lab');
const Equipment = require('../models/Equipment');
const Notification = require('../models/Notification');
const Waitlist = require('../models/Waitlist');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const { FIXED_TIME_SLOTS, BOOKING_STATUSES } = require('../utils/constants');
const { isUnderMaintenance, isValidDate } = require('../utils/maintenance');
const { isValidId, sendInvalidId } = require('../utils/http');
const logActivity = require('../utils/activityLog');
const { createVerificationCode, verifyCode } = require('../utils/bookingVerification');

const router = express.Router();
const adminOnly = [authMiddleware, requireRole('admin')];

const parseResourceType = (value) => {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase();
  if (normalized === 'lab') return 'Lab';
  if (normalized === 'equipment') return 'Equipment';
  return null;
};

const getResource = (resourceType, resourceId) =>
  (resourceType === 'Lab' ? Lab : Equipment).findById(resourceId);

const notify = (userId, type, title, message) =>
  Notification.create({ userId, type, title, message });

const validDate = isValidDate;

const notifyNextWaitlistedStudent = async (booking) => {
  const entry = await Waitlist.findOneAndUpdate(
    { resourceType: booking.resourceType, resourceId: booking.resourceId._id || booking.resourceId, date: booking.date, slot: booking.slot, status: 'waiting' },
    { $set: { status: 'notified' } },
    { sort: { createdAt: 1, _id: 1 }, returnDocument: 'after' }
  );
  if (!entry) return;
  try {
    await notify(entry.userId, 'waitlist_available', 'A waitlisted slot is available',
      `A slot for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) has opened. Submit a booking request soon to claim it.`);
  } catch (error) {
    await Waitlist.updateOne({ _id: entry._id, status: 'notified' }, { $set: { status: 'waiting' } });
    console.error(`Waitlist notification failed: ${error.message}`);
  }
};

router.get('/availability', authMiddleware, async (req, res) => {
  const resourceType = parseResourceType(req.query.resourceType);
  const { resourceId, date } = req.query;
  if (!resourceType) return res.status(400).json({ message: 'resourceType must be lab or equipment' });
  if (!isValidId(resourceId)) return sendInvalidId(res);
  if (!validDate(date)) return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD date' });

  const resource = await getResource(resourceType, resourceId);
  if (!resource) return res.status(404).json({ message: 'Resource not found' });
  const bookings = await Booking.find({
    resourceId,
    date,
    status: { $in: ['pending', 'approved'] },
  }).select('slot');
  const bookedSlots = new Set(bookings.map((booking) => booking.slot));

  return res.json({
    resourceType: resourceType.toLowerCase(),
    resourceId,
    date,
    slots: FIXED_TIME_SLOTS.map((slot) => ({
      slot,
      status: isUnderMaintenance(resource, date, slot)
        ? 'maintenance'
        : bookedSlots.has(slot)
          ? 'booked'
          : 'available',
    })),
  });
});

router.post('/', authMiddleware, async (req, res) => {
  const resourceType = parseResourceType(req.body.resourceType);
  const { resourceId, date, slot, purpose } = req.body;
  if (!resourceType) return res.status(400).json({ message: 'resourceType must be lab or equipment' });
  if (!isValidId(resourceId)) return sendInvalidId(res);
  if (!validDate(date)) return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD date' });
  if (!FIXED_TIME_SLOTS.includes(slot)) {
    return res.status(400).json({ message: 'slot must be one of the standard time slots' });
  }
  if (typeof purpose !== 'string' || !purpose.trim()) {
    return res.status(400).json({ message: 'purpose is required' });
  }

  const resource = await getResource(resourceType, resourceId);
  if (!resource) return res.status(404).json({ message: 'Resource not found' });
  if (isUnderMaintenance(resource, date, slot)) {
    return res.status(409).json({ message: 'Resource is under maintenance for this slot' });
  }

  const booking = await Booking.create({
    resourceType,
    resourceId,
    userId: req.user.id,
    date,
    slot,
    purpose: purpose.trim(),
    status: 'pending',
  });
  await Waitlist.updateOne(
    { resourceType, resourceId, userId: req.user.id, date, slot, status: 'notified' },
    { $set: { status: 'fulfilled' } }
  );
  await logActivity(req, 'created', 'Booking', booking._id, `Requested ${resource.name} for ${date} (${slot})`, { resourceType, resourceId, status: 'pending' });
  await notify(req.user.id, 'booking_created', 'Booking request submitted',
    `Your booking request for ${resource.name} on ${date} (${slot}) is pending review.`);

  return res.status(201).json({ booking: await booking.populate('resourceId') });
});

router.get('/my', authMiddleware, async (req, res) => {
  const bookings = await Booking.find({ userId: req.user.id })
    .populate('resourceId')
    .sort({ createdAt: -1 });
  return res.json(bookings);
});

router.get('/upcoming-reminders', authMiddleware, async (req, res) => {
  const now = new Date();
  const until = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const bookings = await Booking.find({ userId: req.user.id, status: 'approved' }).populate('resourceId', 'name').lean();
  const upcoming = bookings.filter((booking) => {
    const startTime = booking.slot?.split('-')[0];
    if (!startTime) return false;
    const start = new Date(`${booking.date}T${startTime}:00.000Z`);
    return start >= now && start <= until;
  });
  const notifications = [];
  for (const booking of upcoming) {
    try {
      const notification = await Notification.findOneAndUpdate(
        { userId: req.user.id, type: 'booking_reminder', bookingId: booking._id },
        { $setOnInsert: {
          userId: req.user.id,
          type: 'booking_reminder',
          bookingId: booking._id,
          title: 'Upcoming booking reminder',
          message: `Your booking for ${booking.resourceId?.name || 'a campus resource'} starts on ${booking.date} at ${booking.slot.split('-')[0]}.`,
        } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );
      notifications.push(notification);
    } catch (error) {
      if (error.code !== 11000) throw error;
      const existing = await Notification.findOne({ userId: req.user.id, type: 'booking_reminder', bookingId: booking._id });
      if (existing) notifications.push(existing);
    }
  }
  return res.json({ count: notifications.length, notifications });
});

router.post('/check-in', authMiddleware, requireRole('admin', 'lab_staff'), async (req, res) => {
  const { verificationCode } = req.body;
  if (typeof verificationCode !== 'string' || !verificationCode.trim()) return res.status(400).json({ message: 'verificationCode is required' });
  let payload;
  try { payload = verifyCode(verificationCode.trim()); }
  catch { return res.status(400).json({ message: 'Verification code is invalid or expired' }); }
  const booking = await Booking.findOneAndUpdate(
    { _id: payload.bookingId, verificationCode: verificationCode.trim(), status: 'approved', checkedInAt: null, noShow: { $ne: true } },
    { $set: { checkedInAt: new Date() } },
    { returnDocument: 'after', runValidators: true }
  ).select('+verificationCode').populate('resourceId', 'name');
  if (!booking) {
    const exists = await Booking.exists({ _id: payload.bookingId, verificationCode: verificationCode.trim() });
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Booking is already checked in or is no longer active' : 'Booking verification code was not found' });
  }
  await logActivity(req, 'checked_in', 'Booking', booking._id, `Checked in ${booking.resourceId?.name || 'booking'}`);
  return res.json({ booking: { id: booking._id, resourceName: booking.resourceId?.name, date: booking.date, slot: booking.slot, checkedInAt: booking.checkedInAt } });
});

router.post('/check-out', authMiddleware, requireRole('admin', 'lab_staff'), async (req, res) => {
  const { verificationCode } = req.body;
  if (typeof verificationCode !== 'string' || !verificationCode.trim()) return res.status(400).json({ message: 'verificationCode is required' });
  let payload;
  try { payload = verifyCode(verificationCode.trim()); }
  catch { return res.status(400).json({ message: 'Verification code is invalid or expired' }); }
  const booking = await Booking.findOneAndUpdate(
    { _id: payload.bookingId, verificationCode: verificationCode.trim(), status: 'approved', checkedInAt: { $ne: null }, checkedOutAt: null, noShow: { $ne: true } },
    { $set: { checkedOutAt: new Date(), status: 'completed' } },
    { returnDocument: 'after', runValidators: true }
  ).select('+verificationCode').populate('resourceId', 'name');
  if (!booking) {
    const exists = await Booking.exists({ _id: payload.bookingId, verificationCode: verificationCode.trim() });
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Booking is not checked in or is no longer active' : 'Booking verification code was not found' });
  }
  await logActivity(req, 'checked_out', 'Booking', booking._id, `Checked out ${booking.resourceId?.name || 'booking'}`);
  return res.json({ booking: { id: booking._id, resourceName: booking.resourceId?.name, date: booking.date, slot: booking.slot, checkedOutAt: booking.checkedOutAt } });
});

router.get('/:id/qr', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const booking = await Booking.findById(req.params.id).select('+verificationCode').populate('resourceId', 'name');
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  if (req.user.role !== 'admin' && req.user.role !== 'lab_staff' && booking.userId.toString() !== req.user.id) {
    return res.status(403).json({ message: 'You cannot access this booking verification code' });
  }
  if (booking.status !== 'approved' || !booking.verificationCode) return res.status(409).json({ message: 'A verification code is available after approval' });
  let payload;
  try { payload = verifyCode(booking.verificationCode); }
  catch { return res.status(410).json({ message: 'This booking verification code has expired' }); }
  return res.json({ format: 'campusslot-booking-verification', payload: booking.verificationCode, verificationCode: booking.verificationCode, expiresAt: new Date(payload.exp * 1000), booking: { id: booking._id, resourceName: booking.resourceId?.name, date: booking.date, slot: booking.slot } });
});

router.post('/:id/no-show', authMiddleware, requireRole('admin', 'lab_staff'), async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: 'approved', checkedInAt: null, noShow: { $ne: true } },
    { $set: { noShow: true, status: 'completed' } },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId', 'name');
  if (!booking) return res.status(409).json({ message: 'Booking cannot be marked as a no-show' });
  await logActivity(req, 'no_show', 'Booking', booking._id, `Marked ${booking.resourceId?.name || 'booking'} as a no-show`);
  return res.json({ booking: { id: booking._id, resourceName: booking.resourceId?.name, date: booking.date, slot: booking.slot, noShow: booking.noShow } });
});

router.get('/', ...adminOnly, async (req, res) => {
  const filter = {};
  if (req.query.status) {
    if (!BOOKING_STATUSES.includes(req.query.status)) {
      return res.status(400).json({ message: 'Invalid booking status' });
    }
    filter.status = req.query.status;
  }
  if (req.query.date) {
    if (!validDate(req.query.date)) return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD date' });
    filter.date = req.query.date;
  }
  if (req.query.resourceType) {
    const resourceType = parseResourceType(req.query.resourceType);
    if (!resourceType) return res.status(400).json({ message: 'resourceType must be lab or equipment' });
    filter.resourceType = resourceType;
  }

  return res.json(await Booking.find(filter)
    .populate('resourceId')
    .populate('userId', 'name email role')
    .sort({ createdAt: -1 }));
});

router.patch('/:id/approve', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const pending = await Booking.findOne({ _id: req.params.id, status: 'pending' });
  if (!pending) {
    const exists = await Booking.exists({ _id: req.params.id });
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Only pending bookings can be approved' : 'Booking not found' });
  }
  const update = { status: 'approved' };
  update.verificationCode = createVerificationCode(pending);
  if (req.body.adminRemarks !== undefined) update.adminNote = String(req.body.adminRemarks).trim();
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: update },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId');
  if (!booking) {
    const exists = await Booking.exists({ _id: req.params.id });
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Only pending bookings can be approved' : 'Booking not found' });
  }
  await logActivity(req, 'approved', 'Booking', booking._id, `Approved booking for ${booking.resourceId.name}`, { date: booking.date, slot: booking.slot });
  await notify(booking.userId, 'booking_approved', 'Booking approved',
    `Your booking for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) was approved.`);
  return res.json(booking);
});

router.patch('/:id/reject', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const update = { status: 'rejected' };
  if (req.body.adminRemarks !== undefined) update.adminNote = String(req.body.adminRemarks).trim();
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: update },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId');
  if (!booking) {
    const exists = await Booking.exists({ _id: req.params.id });
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Only pending bookings can be rejected' : 'Booking not found' });
  }
  await logActivity(req, 'rejected', 'Booking', booking._id, `Rejected booking for ${booking.resourceId.name}`, { date: booking.date, slot: booking.slot });
  await notifyNextWaitlistedStudent(booking);
  await notify(booking.userId, 'booking_rejected', 'Booking rejected',
    `Your booking for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) was rejected.`);
  return res.json(booking);
});

router.patch('/:id/cancel', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const existing = await Booking.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Booking not found' });
  if (req.user.role !== 'admin' && existing.userId.toString() !== req.user.id) {
    return res.status(403).json({ message: 'You cannot cancel this booking' });
  }

  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ['pending', 'approved'] } },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId');
  if (!booking) return res.status(409).json({ message: 'Only pending or approved bookings can be cancelled' });

  await logActivity(req, 'cancelled', 'Booking', booking._id, `Cancelled booking for ${booking.resourceId.name}`, { date: booking.date, slot: booking.slot });
  await notifyNextWaitlistedStudent(booking);
  await notify(booking.userId, 'booking_cancelled', 'Booking cancelled',
    `Your booking for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) was cancelled.`);
  return res.json(booking);
});

module.exports = router;
