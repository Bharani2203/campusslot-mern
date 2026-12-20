const express = require('express');
const { z } = require('zod');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');
const { comparePassword, hashPassword, signToken } = require('../utils/auth');
const logActivity = require('../utils/activityLog');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email('A valid email is required').transform((email) => email.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['student', 'admin']).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('A valid email is required').transform((email) => email.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  department: user.department || '',
  rollNo: user.rollNo || '',
});

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid registration details', errors: parsed.error.issues });
  }

  const { name, email, password, role } = parsed.data;
  if (role === 'admin') {
    return res.status(403).json({ message: 'Admin accounts cannot be registered publicly' });
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await hashPassword(password),
    role: 'student',
  });

  req.user = { id: user._id.toString(), email: user.email };
  await logActivity(req, 'registered', 'User', user._id, 'Created an account');

  return res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid login details', errors: parsed.error.issues });
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({ email });
  if (!user || !(await comparePassword(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  req.user = { id: user._id.toString(), email: user.email };
  await logActivity(req, 'logged_in', 'User', user._id, 'Signed in');

  return res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', authMiddleware, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  return res.json({ user: publicUser(user) });
});

module.exports = router;
