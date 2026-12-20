const express = require('express');
const Equipment = require('../models/Equipment');
const Lab = require('../models/Lab');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const { updateMaintenance } = require('../utils/maintenance');
const { isValidId, sendInvalidId } = require('../utils/http');
const logActivity = require('../utils/activityLog');

const router = express.Router();
const adminOnly = [authMiddleware, requireRole('admin')];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', authMiddleware, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.labId) {
    if (!isValidId(req.query.labId)) return sendInvalidId(res);
    filter.labId = req.query.labId;
  }
  const query = req.query.q || req.query.search;
  if (query) filter.$or = [
    { name: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { serialNo: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { description: { $regex: escapeRegex(String(query)), $options: 'i' } },
    { category: { $regex: escapeRegex(String(query)), $options: 'i' } },
  ];

  return res.json(await Equipment.find(filter).populate('labId', 'name location').sort({ name: 1 }));
});

router.post('/', ...adminOnly, async (req, res) => {
  const { labId } = req.body;
  if (!isValidId(labId)) return sendInvalidId(res);
  if (!(await Lab.exists({ _id: labId }))) {
    return res.status(400).json({ message: 'labId does not refer to an existing lab' });
  }
  if (req.body.availableQuantity !== undefined && req.body.totalQuantity !== undefined && req.body.availableQuantity > req.body.totalQuantity) {
    return res.status(400).json({ message: 'availableQuantity cannot exceed totalQuantity' });
  }
  const equipment = await Equipment.create(req.body);
  await logActivity(req, 'created', 'Equipment', equipment._id, `Created equipment ${equipment.name}`, { category: equipment.category });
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
  const current = await Equipment.findById(req.params.id).select('totalQuantity availableQuantity');
  if (!current) return res.status(404).json({ message: 'Equipment not found' });
  const requestedTotal = req.body.totalQuantity ?? current.totalQuantity;
  const requestedAvailable = req.body.availableQuantity ?? current.availableQuantity;
  if (requestedAvailable > requestedTotal) {
    return res.status(400).json({ message: 'availableQuantity cannot exceed totalQuantity' });
  }

  const equipment = await Equipment.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  }).populate('labId', 'name location');
  if (!equipment) return res.status(404).json({ message: 'Equipment not found' });
  if (req.body.status !== undefined || req.body.maintenanceStart !== undefined || req.body.maintenanceEnd !== undefined) {
    await logActivity(req, 'maintenance_toggled', 'Equipment', equipment._id, `Changed maintenance status for ${equipment.name}`, { status: equipment.status });
  }
  await logActivity(req, 'updated', 'Equipment', equipment._id, `Updated equipment ${equipment.name}`, { category: equipment.category });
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
  await logActivity(req, 'deleted', 'Equipment', equipment._id, `Deleted equipment ${equipment.name}`);
  return res.status(204).end();
});

router.patch('/:id/maintenance', ...adminOnly, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) return res.status(404).json({ message: 'Equipment not found' });

  const result = updateMaintenance(equipment, req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  await equipment.save();
  await logActivity(req, 'maintenance_toggled', 'Equipment', equipment._id, `Changed maintenance status for ${equipment.name}`, { status: equipment.status });
  return res.json(equipment);
});

module.exports = router;
