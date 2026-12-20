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
const { createVerificationCredentials, createVerificationToken, verifyToken } = require('../utils/bookingVerification');
const { getResourceCapacity, syncSlotCapacity, reserveSlot, releaseSlot } = require('../utils/slotCapacity');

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
  const capacityType = resourceType === 'Lab' ? 'seats' : 'equipment';
  const capacity = getResourceCapacity(resourceType, resource);
  const slotCapacities = await Promise.all(FIXED_TIME_SLOTS.map((slot) =>
    syncSlotCapacity({ resourceId, date, slot, capacity })
  ));

  return res.json({
    resourceType: resourceType.toLowerCase(),
    resourceId,
    date,
    capacity,
    capacityType,
    slots: slotCapacities.map((slotCapacity) => ({
      slot: slotCapacity.slot,
      capacity: slotCapacity.capacity,
      bookedCount: slotCapacity.bookedCount,
      remainingCapacity: Math.max(0, slotCapacity.capacity - slotCapacity.bookedCount),
      isFull: slotCapacity.bookedCount >= slotCapacity.capacity,
      status: isUnderMaintenance(resource, date, slotCapacity.slot)
        ? 'maintenance'
        : slotCapacity.bookedCount >= slotCapacity.capacity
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

  const duplicate = await Booking.exists({
    resourceId,
    date,
    slot,
    userId: req.user.id,
    status: { $in: ['pending', 'approved'] },
  });
  if (duplicate) return res.status(409).json({ message: 'You already have an active booking for this slot' });
  const capacity = getResourceCapacity(resourceType, resource);
  const reservation = await reserveSlot({ resourceId, date, slot, capacity });
  if (!reservation) return res.status(409).json({ message: 'This slot is full' });

  let booking;
  try {
    booking = await Booking.create({
      resourceType,
      resourceId,
      userId: req.user.id,
      date,
      slot,
      purpose: purpose.trim(),
      status: 'pending',
    });
  } catch (error) {
    await releaseSlot({ resourceId, date, slot });
    if (error.code === 11000) return res.status(409).json({ message: 'You already have an active booking for this slot' });
    throw error;
  }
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
  const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  if (!code && !token) return res.status(400).json({ message: 'code or token is required' });
  if (code && !/^[A-Z0-9]{6}$/.test(code)) return res.status(400).json({ message: 'code must contain six letters or numbers' });
  let lookup;
  try { lookup = code ? { verificationCode: code } : { _id: verifyToken(token).bookingId, verificationToken: token }; }
  catch { return res.status(400).json({ message: 'Verification token is invalid or expired' }); }
  const booking = await Booking.findOneAndUpdate(
    { ...lookup, status: 'approved', checkedInAt: null, noShow: { $ne: true } },
    { $set: { checkedInAt: new Date() } },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId', 'name');
  if (!booking) {
    const exists = await Booking.exists(lookup);
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Booking is already checked in or is no longer active' : 'Booking verification code was not found' });
  }
  await logActivity(req, 'checked_in', 'Booking', booking._id, `Checked in ${booking.resourceId?.name || 'booking'}`);
  return res.json({ booking: { id: booking._id, resourceName: booking.resourceId?.name, date: booking.date, slot: booking.slot, checkedInAt: booking.checkedInAt } });
});

router.post('/check-out', authMiddleware, requireRole('admin', 'lab_staff'), async (req, res) => {
  const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  if (!code && !token) return res.status(400).json({ message: 'code or token is required' });
  if (code && !/^[A-Z0-9]{6}$/.test(code)) return res.status(400).json({ message: 'code must contain six letters or numbers' });
  let lookup;
  try { lookup = code ? { verificationCode: code } : { _id: verifyToken(token).bookingId, verificationToken: token }; }
  catch { return res.status(400).json({ message: 'Verification token is invalid or expired' }); }
  const booking = await Booking.findOneAndUpdate(
    { ...lookup, status: 'approved', checkedInAt: { $ne: null }, checkedOutAt: null, noShow: { $ne: true } },
    { $set: { checkedOutAt: new Date(), status: 'completed' } },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId', 'name');
  if (!booking) {
    const exists = await Booking.exists(lookup);
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Booking is not checked in or is no longer active' : 'Booking verification code was not found' });
  }
  await logActivity(req, 'checked_out', 'Booking', booking._id, `Checked out ${booking.resourceId?.name || 'booking'}`);
  await releaseSlot(booking);
  return res.json({ booking: { id: booking._id, resourceName: booking.resourceId?.name, date: booking.date, slot: booking.slot, checkedOutAt: booking.checkedOutAt } });
});

router.get('/:id/qr', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const booking = await Booking.findById(req.params.id).select('+verificationCode +verificationToken').populate('resourceId', 'name');
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  if (req.user.role !== 'admin' && req.user.role !== 'lab_staff' && booking.userId.toString() !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden: you cannot access this booking verification code' });
  }
  if (booking.status !== 'approved') {
    const messages = {
      pending: 'Booking is pending approval; a verification code is not available yet.',
      rejected: 'Booking was rejected; a verification code is not available.',
      cancelled: 'Booking was cancelled; its verification code is no longer available.',
      completed: 'Booking is completed; its verification code is no longer available.',
    };
    return res.status(409).json({ message: messages[booking.status] || `Booking status is ${booking.status}; verification is unavailable.` });
  }

  let tokenPayload = null;
  if (booking.verificationToken) {
    try { tokenPayload = verifyToken(booking.verificationToken); }
    catch { tokenPayload = null; }
  }
  const validCode = /^[A-Z0-9]{6}$/.test(booking.verificationCode || '');
  const validToken = tokenPayload?.bookingId === booking._id.toString();
  if (!validCode || !validToken) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const credentials = !validCode ? createVerificationCredentials(booking) : {
        code: booking.verificationCode,
        token: createVerificationToken(booking),
      };
      booking.verificationCode = credentials.code;
      booking.verificationToken = credentials.token;
      try {
        await booking.save();
        tokenPayload = verifyToken(booking.verificationToken);
        break;
      } catch (error) {
        if (error.code !== 11000 || validCode || attempt === 4) throw error;
      }
    }
  } else {
    tokenPayload = verifyToken(booking.verificationToken);
  }
  return res.json({ code: booking.verificationCode, token: booking.verificationToken, expiresAt: new Date(tokenPayload.exp * 1000) });
});

router.post('/:id/no-show', authMiddleware, requireRole('admin', 'lab_staff'), async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: 'approved', checkedInAt: null, noShow: { $ne: true } },
    { $set: { noShow: true, status: 'completed' } },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId', 'name');
  if (!booking) return res.status(409).json({ message: 'Booking cannot be marked as a no-show' });
  await releaseSlot(booking);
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
  if (req.query.resourceId) {
    if (!isValidId(req.query.resourceId)) return sendInvalidId(res);
    filter.resourceId = req.query.resourceId;
  }

  return res.json(await Booking.find(filter)
    .populate('resourceId')
    .populate('userId', 'name email role')
    .sort({ createdAt: -1 }));
});

const updateBookingDecision = async (req, res, decision) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const remarks = req.body.adminRemarks === undefined ? undefined : String(req.body.adminRemarks).trim();
  if (decision === 'approved') {
    const pending = await Booking.findOne({ _id: req.params.id, status: 'pending' });
    if (!pending) {
      const exists = await Booking.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ message: exists ? 'Only pending bookings can be approved' : 'Booking not found' });
    }
    const verification = createVerificationCredentials(pending);
    const update = { status: 'approved', verificationCode: verification.code, verificationToken: verification.token };
    if (remarks !== undefined) update.adminNote = remarks;
    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).populate('resourceId');
    if (!booking) return res.status(409).json({ message: 'Booking changed before approval could be saved' });
    await logActivity(req, 'approved', 'Booking', booking._id, `Approved booking for ${booking.resourceId.name}`, { date: booking.date, slot: booking.slot });
    await notify(booking.userId, 'booking_approved', 'Booking approved',
      `Your booking for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) was approved.`);
    return res.json(booking);
  }

  const update = { status: 'rejected' };
  if (remarks !== undefined) update.adminNote = remarks;
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: update },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId');
  if (!booking) {
    const exists = await Booking.exists({ _id: req.params.id });
    return res.status(exists ? 409 : 404).json({ message: exists ? 'Only pending bookings can be rejected' : 'Booking not found' });
  }
  await releaseSlot(booking);
  await logActivity(req, 'rejected', 'Booking', booking._id, `Rejected booking for ${booking.resourceId.name}`, { date: booking.date, slot: booking.slot });
  await notifyNextWaitlistedStudent(booking);
  await notify(booking.userId, 'booking_rejected', 'Booking rejected',
    `Your booking for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) was rejected.`);
  return res.json(booking);
};

router.patch('/:id/approve', ...adminOnly, async (req, res) => updateBookingDecision(req, res, 'approved'));
router.patch('/:id/reject', ...adminOnly, async (req, res) => updateBookingDecision(req, res, 'rejected'));
router.patch('/:id/decision', ...adminOnly, async (req, res) => {
  const value = req.body.decision || req.body.status;
  if (['approve', 'approved'].includes(value)) return updateBookingDecision(req, res, 'approved');
  if (['reject', 'rejected'].includes(value)) return updateBookingDecision(req, res, 'rejected');
  return res.status(400).json({ message: 'decision must be approve or reject' });
});

router.patch('/:id/cancel', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const existing = await Booking.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Booking not found' });
  if (req.user.role !== 'admin' && existing.userId.toString() !== req.user.id) {
    return res.status(403).json({ message: 'You cannot cancel this booking' });
  }

  const reason = req.body?.reason ?? req.body?.adminNote;
  if (req.user.role === 'admin' && reason !== undefined && (typeof reason !== 'string' || reason.length > 500)) {
    return res.status(400).json({ message: 'Cancellation reason must be 500 characters or fewer' });
  }
  const update = { status: 'cancelled' };
  if (req.user.role === 'admin' && typeof reason === 'string' && reason.trim()) {
    update.adminNote = reason.trim();
  }
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ['pending', 'approved'] } },
    { $set: update },
    { returnDocument: 'after', runValidators: true }
  ).populate('resourceId');
  if (!booking) return res.status(409).json({ message: 'Only pending or approved bookings can be cancelled' });

  await releaseSlot(booking);
  await logActivity(req, 'cancelled', 'Booking', booking._id, `Cancelled booking for ${booking.resourceId.name}`, { date: booking.date, slot: booking.slot, reason: typeof reason === 'string' ? reason.trim() : '' });
  await notifyNextWaitlistedStudent(booking);
  await notify(booking.userId, 'booking_cancelled', 'Booking cancelled',
    `Your booking for ${booking.resourceId.name} on ${booking.date} (${booking.slot}) was cancelled.`);
  return res.json(booking);
});

module.exports = router;
