import rateLimit, { MemoryStore, ipKeyGenerator } from 'express-rate-limit';
import { RATE_LIMIT_CONFIG } from '../config/limits.js';

export const shouldSkipRateLimit = () =>
  process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_TESTS !== 'true';

/**
 * Computes an opaque rate-limit bucket key using the authenticated user's DB ID
 * when available, or a normalized IP address otherwise. Never trusts user-supplied headers.
 */
export const userOrIpKeyGenerator = (req) => {
  if (req.user?._id) {
    return `user:${String(req.user._id)}`;
  }
  return `ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`;
};

export const ipOnlyKeyGenerator = (req) => `ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`;

const registeredStores = [];

const createLimiter = ({
  windowMs,
  max,
  message,
  keyGenerator,
  skip,
}) => {
  const store = new MemoryStore();
  registeredStores.push(store);

  return rateLimit({
    windowMs,
    max,
    store,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    skip: skip || shouldSkipRateLimit,
    message: {
      success: false,
      message,
    },
  });
};

export const authLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.auth,
  keyGenerator: ipOnlyKeyGenerator,
});

export const shouldSkipApiRateLimit = (req) =>
  shouldSkipRateLimit() ||
  req?.path === '/health' ||
  req?.path === '/auth/login' ||
  req?.path === '/auth/register';

export const apiLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.api,
  keyGenerator: ipOnlyKeyGenerator,
  skip: shouldSkipApiRateLimit,
});

export const settingsUpdateLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.settingsUpdate,
  keyGenerator: userOrIpKeyGenerator,
});

export const passwordChangeLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.passwordChange,
  keyGenerator: userOrIpKeyGenerator,
  skip: (req) => shouldSkipRateLimit() || !req.body?.newPassword,
});

export const profileEmailUpdateLimiter = (req, res, next) => {
  if (req.body?.email !== undefined) {
    return settingsUpdateLimiter(req, res, next);
  }
  return next();
};

export const accountDeleteLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.accountDelete,
  keyGenerator: userOrIpKeyGenerator,
});

export const demoResetLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.demoReset,
  keyGenerator: userOrIpKeyGenerator,
});

export const jobReportLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.jobReport,
  keyGenerator: userOrIpKeyGenerator,
});

export const adminLimiter = createLimiter({
  ...RATE_LIMIT_CONFIG.admin,
  keyGenerator: ipOnlyKeyGenerator,
});

/**
 * Resets all in-memory rate-limit counters during test isolation.
 */
export const resetAllRateLimitersForTest = async () => {
  if (process.env.NODE_ENV !== 'test') return;
  await Promise.all(
    registeredStores.map((store) => (typeof store.resetAll === 'function' ? store.resetAll() : Promise.resolve()))
  );
};
