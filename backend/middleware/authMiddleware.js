const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getJwtSecret } = require('../config/env');

/**
 * Verify Bearer JWT token and attach active user to req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  let token = null;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    throw new AppError('Authentication required. Please sign in.', 401);
  }

  const secret = getJwtSecret();
  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch (err) {
    throw new AppError('Session expired or invalid token. Please sign in again.', 401);
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user || user.status !== 'active') {
    throw new AppError('User account is no longer active.', 401);
  }

  req.user = user;
  next();
});

/**
 * Restrict route access to specified user roles.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(
      new AppError(`Access denied. Required role: ${roles.join(' or ')}.`, 403)
    );
  }
  return next();
};

module.exports = { protect, authorize };
