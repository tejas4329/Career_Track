const MIN_PROD_JWT_LENGTH = 32;
const MIN_PROD_CRON_LENGTH = 32;
const JWT_SECRET_PLACEHOLDER = 'replace_with_a_long_random_secret';
const CRON_SECRET_PLACEHOLDER = 'replace_with_a_random_cron_secret';

const isValidHttpOrigin = (entry) => {
  const trimmed = String(entry || '').trim();
  if (!trimmed || trimmed === 'null' || trimmed.includes('*')) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return Boolean(parsed.origin && parsed.origin !== 'null');
  } catch {
    return false;
  }
};

/**
 * Validates required startup environment variables and fails fast with a clear message.
 */
export const validateEnv = (env = process.env) => {
  const missing = [];
  if (!env.MONGO_URI || !String(env.MONGO_URI).trim()) {
    missing.push('MONGO_URI');
  }
  if (!env.JWT_SECRET || !String(env.JWT_SECRET).trim()) {
    missing.push('JWT_SECRET');
  }
  if (!env.CLIENT_URL || !String(env.CLIENT_URL).trim()) {
    missing.push('CLIENT_URL');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. Configure them in server/.env before starting the server.`
    );
  }

  if (env.NODE_ENV === 'production') {
    const mongoUri = String(env.MONGO_URI).trim();
    if (!/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)) {
      throw new Error('MONGO_URI must start with mongodb:// or mongodb+srv:// in production.');
    }

    const jwtSecret = String(env.JWT_SECRET).trim();
    if (jwtSecret === JWT_SECRET_PLACEHOLDER) {
      throw new Error('JWT_SECRET must not use the example placeholder value in production.');
    }
    if (jwtSecret.length < MIN_PROD_JWT_LENGTH) {
      throw new Error(
        `JWT_SECRET must be at least ${MIN_PROD_JWT_LENGTH} characters long in production.`
      );
    }

    const clientUrls = String(env.CLIENT_URL)
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (clientUrls.length === 0 || !clientUrls.every(isValidHttpOrigin)) {
      throw new Error(
        'CLIENT_URL must contain valid comma-separated http(s) origins (no wildcards) in production.'
      );
    }
  }

  const cronSecret =
    env.CRON_SECRET === undefined || env.CRON_SECRET === null
      ? ''
      : String(env.CRON_SECRET).trim();

  if (env.NODE_ENV === 'production' && cronSecret.length > 0) {
    if (cronSecret === CRON_SECRET_PLACEHOLDER) {
      throw new Error(
        'CRON_SECRET must not use the example placeholder value in production.'
      );
    }
    if (cronSecret.length < MIN_PROD_CRON_LENGTH) {
      throw new Error(
        `CRON_SECRET must be at least ${MIN_PROD_CRON_LENGTH} characters long when configured in production.`
      );
    }
  }
};

