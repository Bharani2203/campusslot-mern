const express = require('express');
const Lab = require('../models/Lab');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const { updateMaintenance } = require('../utils/maintenance');
const { isValidId, sendInvalidId } = require('../utils/http');

const router = express.Router();
const adminOnly = [authMiddleware, requireRole('admin')];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', authMiddleware, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const query = req.query.q || req.query.search;
  if (query) filter.$or = [
    { name: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { location: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { description: { $regex: escapeRegex(String(query)), $options: 'i' } },
  ];

  return res.json(await Lab.find(filter).sort({ name: 1 }));
});

router.post('/', ...adminOnly, async (req, res) => {
  const lab = await Lab.create(req.body);
  return res.status(201).json(lab);
});

router.put('/:id', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const lab = await Lab.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!lab) return res.status(404).json({ message: 'Lab not found' });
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
  return res.status(204).end();
});

router.patch('/:id/maintenance', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const lab = await Lab.findById(req.params.id);
  if (!lab) return res.status(404).json({ message: 'Lab not found' });

  const result = updateMaintenance(lab, req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  await lab.save();
  return res.json(lab);
});

module.exports = router;
