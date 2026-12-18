const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const authorization = req.get('authorization');
  const parts = authorization ? authorization.split(' ') : [];
  const [scheme, token] = parts;

  if (parts.length !== 2 || scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  try {
    const payload = jwt.verify(token, secret);
    if (!payload.id || !payload.role || !payload.email) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    req.user = { id: payload.id, role: payload.role, email: payload.email };
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = authMiddleware;
