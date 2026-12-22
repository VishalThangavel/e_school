const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/env');

function generateToken(user) {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    secret,
    { expiresIn }
  );
}

module.exports = generateToken;
