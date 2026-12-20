const express = require('express');
const ActivityLog = require('../models/ActivityLog');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const { BOOKING_STATUSES } = require('../utils/constants');

const router = express.Router();
const adminOnly = [authMiddleware, requireRole('admin')];

router.get('/activity-logs', ...adminOnly, async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const filter = {};
  if (req.query.action) filter.action = String(req.query.action);
  if (req.query.entityType) filter.entityType = String(req.query.entityType);
  if (req.query.actorId) filter.actorId = req.query.actorId;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) filter.createdAt.$lte = new Date(req.query.to);
  }
  if (req.query.q) {
    const escaped = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ summary: { $regex: escaped, $options: 'i' } }, { actorName: { $regex: escaped, $options: 'i' } }, { actorEmail: { $regex: escaped, $options: 'i' } }];
  }
  const [items, total] = await Promise.all([
    ActivityLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ActivityLog.countDocuments(filter),
  ]);
  return res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
});

const csvCell = (input) => {
  let value = input == null ? '' : String(input);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(value)) value = `'${value}`;
  return `"${value.replace(/"/g, '""')}"`;
};
const csvRow = (values) => `${values.map(csvCell).join(',')}\r\n`;

router.get('/reports/bookings.csv', ...adminOnly, async (req, res) => {
  const filter = {};
  if (req.query.status) {
    if (!BOOKING_STATUSES.includes(req.query.status)) return res.status(400).json({ message: 'Invalid booking status' });
    filter.status = req.query.status;
  }
  if (req.query.resourceType) {
    const normalized = String(req.query.resourceType).toLowerCase();
    if (!['lab', 'equipment'].includes(normalized)) return res.status(400).json({ message: 'resourceType must be lab or equipment' });
    filter.resourceType = normalized === 'lab' ? 'Lab' : 'Equipment';
  }
  if (req.query.from || req.query.to) {
    filter.date = {};
    if (req.query.from && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)) filter.date.$gte = req.query.from;
    if (req.query.to && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) filter.date.$lte = req.query.to;
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="campusslot-bookings.csv"');
  res.write(csvRow(['Booking ID', 'Created At (UTC)', 'Student Name', 'Student Email', 'Resource Type', 'Resource Name', 'Date', 'Slot', 'Purpose', 'Status', 'Admin Note']));
  const cursor = Booking.find(filter).populate('userId', 'name email').populate('resourceId', 'name').sort({ createdAt: 1, _id: 1 }).lean().cursor();
  for await (const booking of cursor) {
    if (res.destroyed) break;
    res.write(csvRow([
      booking._id, booking.createdAt?.toISOString(), booking.userId?.name, booking.userId?.email,
      booking.resourceType, booking.resourceId?.name, booking.date, booking.slot, booking.purpose,
      booking.status, booking.adminNote,
    ]));
  }
  return res.end();
});

module.exports = router;
