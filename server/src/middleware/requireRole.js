const { ROLES } = require('../utils/constants');

const requireRole = (...roles) => (req, res, next) => {
  const allowedRoles = roles.length ? roles : ROLES;

  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (!allowedRoles.every((role) => ROLES.includes(role))) {
    return res.status(500).json({ message: 'Invalid role configuration' });
  }

  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  return next();
};

module.exports = requireRole;
