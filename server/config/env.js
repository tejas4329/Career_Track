const MIN_PROD_JWT_LENGTH = 32;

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

  if (env.NODE_ENV === 'production' && String(env.JWT_SECRET).trim().length < MIN_PROD_JWT_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_PROD_JWT_LENGTH} characters long in production.`
    );
  }
};

