const express = require('express');
const { z } = require('zod');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');
const { comparePassword, hashPassword } = require('../utils/auth');
const logActivity = require('../utils/activityLog');

const router = express.Router();
const profileSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  department: z.string().trim().max(100).optional(),
  rollNo: z.string().trim().max(50).optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one profile field is required');
const publicProfile = (user) => ({ id: user._id.toString(), name: user.name, email: user.email, role: user.role, department: user.department || '', rollNo: user.rollNo || '' });

router.get('/me', authMiddleware, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ message: 'Invalid or expired token' });
  return res.json({ user: publicProfile(user) });
});

router.patch('/me', authMiddleware, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid profile details', errors: parsed.error.issues });
  const user = await User.findByIdAndUpdate(req.user.id, { $set: parsed.data }, { returnDocument: 'after', runValidators: true });
  if (!user) return res.status(401).json({ message: 'Invalid or expired token' });
  await logActivity(req, 'profile_updated', 'User', user._id, 'Updated profile details', { fields: Object.keys(parsed.data) });
  return res.json({ user: publicProfile(user) });
});

router.patch('/me/password', authMiddleware, async (req, res) => {
  const schema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8, 'Password must be at least 8 characters') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid password details', errors: parsed.error.issues });
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ message: 'Invalid or expired token' });
  if (!(await comparePassword(parsed.data.currentPassword, user.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect' });
  user.passwordHash = await hashPassword(parsed.data.newPassword);
  await user.save();
  await logActivity(req, 'password_changed', 'User', user._id, 'Changed account password');
  return res.json({ message: 'Password updated successfully' });
});

module.exports = router;
