const crypto = require('crypto');

const INSECURE_PLACEHOLDERS = new Set([
  'replace_with_a_strong_random_jwt_secret_key',
  'eschool360_dev_jwt_secret_2026',
  'eschool360_dev_jwt_secret_2026_change_in_prod',
  'secret',
  'changeme',
]);

let ephemeralTestSecret = null;

function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET;
  const isProd = process.env.NODE_ENV === 'production';
  const isTest = process.env.NODE_ENV === 'test';

  if (isProd) {
    if (!envSecret || envSecret.length < 32 || INSECURE_PLACEHOLDERS.has(envSecret)) {
      throw new Error(
        'FATAL: JWT_SECRET must be set to a strong random value (min 32 characters) in production.'
      );
    }
    return envSecret;
  }

  if (envSecret && envSecret.trim().length > 0) {
    return envSecret;
  }

  if (isTest) {
    if (!ephemeralTestSecret) {
      ephemeralTestSecret = crypto.randomBytes(32).toString('hex');
    }
    return ephemeralTestSecret;
  }

  throw new Error(
    'FATAL: JWT_SECRET is not configured in environment variables (.env).'
  );
}

function getAllowedOrigins() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function validateEnv() {
  getJwtSecret();
  if (process.env.NODE_ENV === 'production' && process.env.USE_IN_MEMORY_DB === 'true') {
    throw new Error('FATAL: USE_IN_MEMORY_DB cannot be enabled in production.');
  }
}

module.exports = {
  getJwtSecret,
  getAllowedOrigins,
  validateEnv,
};
