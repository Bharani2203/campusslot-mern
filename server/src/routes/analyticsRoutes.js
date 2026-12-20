const express = require('express');
const Booking = require('../models/Booking');
const Lab = require('../models/Lab');
const Equipment = require('../models/Equipment');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');

const router = express.Router();

router.get('/summary', authMiddleware, requireRole('admin'), async (req, res) => {
  const requestedDays = Number(req.query.days);
  const days = [7, 14].includes(requestedDays) ? requestedDays : 7;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - days + 1);

  const [
    totalBookings,
    pendingCount,
    approvedCount,
    cancelledCount,
    totalLabs,
    totalEquipment,
    noShowCount,
    bookingsByStatus,
    bookingsByResource,
    bookingsByDateRows,
  ] = await Promise.all([
    Booking.countDocuments(),
    Booking.countDocuments({ status: 'pending' }),
    Booking.countDocuments({ status: 'approved' }),
    Booking.countDocuments({ status: 'cancelled' }),
    Lab.countDocuments(),
    Equipment.countDocuments(),
    Booking.countDocuments({ noShow: true }),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Booking.aggregate([{ $group: { _id: '$resourceType', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Booking.aggregate([
      { $match: { createdAt: { $gte: start, $lt: new Date(today.getTime() + 86400000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const dateCounts = new Map(bookingsByDateRows.map((row) => [row._id, row.count]));
  const bookingsByDate = Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return { date: key, count: dateCounts.get(key) || 0 };
  });

  return res.json({
    totalBookings,
    pendingCount,
    approvedCount,
    cancelledCount,
    totalLabs,
    totalEquipment,
    noShowCount,
    bookingsByStatus: bookingsByStatus.map(({ _id, count }) => ({ status: _id, count })),
    bookingsByResource: bookingsByResource.map(({ _id, count }) => ({ resourceType: _id.toLowerCase(), count })),
    bookingsByDate,
  });
});

module.exports = router;
