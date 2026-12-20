const express = require('express');
const Lab = require('../models/Lab');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const { updateMaintenance, isValidDate, isUnderMaintenance } = require('../utils/maintenance');
const { FIXED_TIME_SLOTS } = require('../utils/constants');
const { isValidId, sendInvalidId } = require('../utils/http');
const logActivity = require('../utils/activityLog');

const router = express.Router();
const adminOnly = [authMiddleware, requireRole('admin')];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', authMiddleware, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = String(req.query.category);
  const query = req.query.q || req.query.search;
  if (query) filter.$or = [
    { name: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { location: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { description: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { category: { $regex: escapeRegex(String(query)), $options: 'i' } },
  ];

  return res.json(await Lab.find(filter).sort({ name: 1 }));
});

router.get('/:id/schedule', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const { date } = req.query;
  if (!isValidDate(date)) return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD date' });
  const lab = await Lab.findById(req.params.id);
  if (!lab) return res.status(404).json({ message: 'Lab not found' });
  const bookings = await Booking.find({ resourceType: 'Lab', resourceId: lab._id, date })
    .populate('userId', 'name email')
    .sort({ createdAt: -1 });
  const capacity = Math.max(1, Number(lab.capacity) || 1);
  const summarize = (items) => ({
    approved: items.filter((booking) => booking.status === 'approved').length,
    pending: items.filter((booking) => booking.status === 'pending').length,
    checkedIn: items.filter((booking) => Boolean(booking.checkedInAt)).length,
    noShow: items.filter((booking) => booking.noShow).length,
  });
  const slots = FIXED_TIME_SLOTS.map((slot) => {
    const slotBookings = bookings.filter((booking) => booking.slot === slot);
    const activeBookings = slotBookings.filter((booking) => ['pending', 'approved'].includes(booking.status));
    return {
      slot,
      capacity,
      bookedCount: activeBookings.length,
      remainingCapacity: Math.max(0, capacity - activeBookings.length),
      isFull: activeBookings.length >= capacity,
      maintenance: isUnderMaintenance(lab, date, slot),
      summary: summarize(slotBookings),
      bookings: slotBookings,
    };
  });
  return res.json({ labId: lab._id, date, capacity, summary: summarize(bookings), slots });
});

router.get('/:id', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const lab = await Lab.findById(req.params.id);
  if (!lab) return res.status(404).json({ message: 'Lab not found' });
  return res.json(lab);
});

router.post('/', ...adminOnly, async (req, res) => {
  const lab = await Lab.create(req.body);
  await logActivity(req, 'created', 'Lab', lab._id, `Created lab ${lab.name}`, { category: lab.category });
  return res.status(201).json(lab);
});

router.put('/:id', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const lab = await Lab.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!lab) return res.status(404).json({ message: 'Lab not found' });
  await logActivity(req, 'updated', 'Lab', lab._id, `Updated lab ${lab.name}`, { category: lab.category });
  return res.json(lab);
});

router.delete('/:id', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const lab = await Lab.findById(req.params.id);
  if (!lab) return res.status(404).json({ message: 'Lab not found' });

  const [equipmentCount, bookingCount] = await Promise.all([
    Equipment.countDocuments({ labId: lab._id }),
    Booking.countDocuments({ resourceType: 'Lab', resourceId: lab._id }),
  ]);
  if (equipmentCount || bookingCount) {
    return res.status(409).json({ message: 'Lab is referenced by equipment or bookings' });
  }

  await lab.deleteOne();
  await logActivity(req, 'deleted', 'Lab', lab._id, `Deleted lab ${lab.name}`);
  return res.status(204).end();
});

router.patch('/:id/maintenance', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const lab = await Lab.findById(req.params.id);
  if (!lab) return res.status(404).json({ message: 'Lab not found' });

  const result = updateMaintenance(lab, req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  await lab.save();
  await logActivity(req, 'maintenance_toggled', 'Lab', lab._id, `Changed maintenance status for ${lab.name}`, { status: lab.status });
  return res.json(lab);
});

module.exports = router;
