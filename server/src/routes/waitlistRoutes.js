const express = require('express');
const Waitlist = require('../models/Waitlist');
const Booking = require('../models/Booking');
const Lab = require('../models/Lab');
const Equipment = require('../models/Equipment');
const authMiddleware = require('../middleware/authMiddleware');
const { FIXED_TIME_SLOTS } = require('../utils/constants');
const { isValidDate } = require('../utils/maintenance');
const { getResourceCapacity } = require('../utils/slotCapacity');
const { isValidId, sendInvalidId } = require('../utils/http');

const router = express.Router();
const parseResourceType = (value) => {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase();
  return normalized === 'lab' ? 'Lab' : normalized === 'equipment' ? 'Equipment' : null;
};

router.post('/', authMiddleware, async (req, res) => {
  const resourceType = parseResourceType(req.body.resourceType);
  const { resourceId, date, slot } = req.body;
  if (!resourceType) return res.status(400).json({ message: 'resourceType must be lab or equipment' });
  if (!isValidId(resourceId)) return sendInvalidId(res);
  if (!isValidDate(date)) return res.status(400).json({ message: 'date must be a valid YYYY-MM-DD date' });
  if (!FIXED_TIME_SLOTS.includes(slot)) return res.status(400).json({ message: 'slot must be one of the standard time slots' });
  const Resource = resourceType === 'Lab' ? Lab : Equipment;
  const resource = await Resource.findById(resourceId);
  if (!resource) return res.status(404).json({ message: 'Resource not found' });
  const bookedCount = await Booking.countDocuments({ resourceType, resourceId, date, slot, status: { $in: ['pending', 'approved'] } });
  const capacity = getResourceCapacity(resourceType, resource);
  if (bookedCount < capacity) return res.status(409).json({ message: 'This slot still has capacity and is not waitlisted' });
  const ownBooking = await Booking.exists({ resourceType, resourceId, userId: req.user.id, date, slot, status: { $in: ['pending', 'approved'] } });
  if (ownBooking) return res.status(409).json({ message: 'You already have an active booking for this slot' });

  try {
    const entry = await Waitlist.create({ resourceType, resourceId, userId: req.user.id, date, slot, status: 'waiting' });
    return res.status(201).json(entry);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'You are already on the waitlist for this slot' });
    throw error;
  }
});

router.patch('/:id/cancel', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const entry = await Waitlist.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, status: { $in: ['waiting', 'notified'] } },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );
  if (!entry) return res.status(404).json({ message: 'Active waitlist entry not found' });
  return res.json(entry);
});

module.exports = router;
