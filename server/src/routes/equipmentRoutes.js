const express = require('express');
const Equipment = require('../models/Equipment');
const Lab = require('../models/Lab');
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
  if (req.query.labId) {
    if (!isValidId(req.query.labId)) return sendInvalidId(res);
    filter.labId = req.query.labId;
  }
  const query = req.query.q || req.query.search;
  if (query) filter.$or = [
    { name: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { serialNo: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { description: { $regex: escapeRegex(String(query)), $options: 'i' } },
  ];

  return res.json(await Equipment.find(filter).populate('labId', 'name location').sort({ name: 1 }));
});

router.post('/', ...adminOnly, async (req, res) => {
  const { labId } = req.body;
  if (!isValidId(labId)) return sendInvalidId(res);
  if (!(await Lab.exists({ _id: labId }))) {
    return res.status(400).json({ message: 'labId does not refer to an existing lab' });
  }
  const equipment = await Equipment.create(req.body);
  return res.status(201).json(await equipment.populate('labId', 'name location'));
});

router.put('/:id', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  if (req.body.labId !== undefined) {
    if (!isValidId(req.body.labId)) return sendInvalidId(res);
    if (!(await Lab.exists({ _id: req.body.labId }))) {
      return res.status(400).json({ message: 'labId does not refer to an existing lab' });
    }
  }

  const equipment = await Equipment.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  }).populate('labId', 'name location');
  if (!equipment) return res.status(404).json({ message: 'Equipment not found' });
  return res.json(equipment);
});

router.delete('/:id', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) return res.status(404).json({ message: 'Equipment not found' });

  const bookingCount = await Booking.countDocuments({
    resourceType: 'Equipment',
    resourceId: equipment._id,
  });
  if (bookingCount) {
    return res.status(409).json({ message: 'Equipment is referenced by bookings' });
  }

  await equipment.deleteOne();
  return res.status(204).end();
});

router.patch('/:id/maintenance', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) return res.status(404).json({ message: 'Equipment not found' });

  const result = updateMaintenance(equipment, req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  await equipment.save();
  return res.json(equipment);
});

module.exports = router;
