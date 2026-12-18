const express = require('express');
const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/authMiddleware');
const { isValidId, sendInvalidId } = require('../utils/http');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const notifications = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 });
  return res.json(notifications);
});

router.patch('/:id/read', authMiddleware, async (req, res) => {
  if (!isValidId(req.params.id)) return sendInvalidId(res);
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { $set: { isRead: true } },
    { returnDocument: 'after' }
  );
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  return res.json(notification);
});

module.exports = router;
