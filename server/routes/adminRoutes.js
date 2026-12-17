import crypto from 'crypto';
import express from 'express';
import { resetDemoUsers } from '../services/seedService.js';
import { refreshLiveJobsForDomain } from '../services/liveJobService.js';
import { validate } from '../middleware/validate.js';
import { adminRefreshJobsQuerySchema } from '../validators/schemas.js';
import { adminLimiter } from '../middleware/rateLimiters.js';

const router = express.Router();

router.use(adminLimiter);

const sha256Digest = (value) => crypto.createHash('sha256').update(value, 'utf8').digest();

export const tokensMatch = (provided, expected) => {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  if (!provided || !expected) return false;
  const a = sha256Digest(provided);
  const b = sha256Digest(expected);
  return crypto.timingSafeEqual(a, b);
};

const requireCronSecret = (req, res, next) => {
  const cronSecret = process.env.CRON_SECRET;
  if (typeof cronSecret !== 'string' || !cronSecret.trim()) {
    return res.status(403).json({
      success: false,
      message: 'Admin cron endpoint is disabled because CRON_SECRET is not configured',
    });
  }

  const providedSecret = req.get('x-cron-secret');
  if (!tokensMatch(providedSecret, cronSecret)) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: invalid or missing x-cron-secret header',
    });
  }

  return next();
};

// @desc    Reset ONLY demo user accounts via scheduled external cron / webhook
// @route   POST /api/admin/reset-demo
// @access  Protected by x-cron-secret header (disabled if CRON_SECRET is unset)
router.post('/reset-demo', requireCronSecret, async (req, res, next) => {
  try {
    const resetEmails = await resetDemoUsers();

    return res.json({
      success: true,
      message: 'Demo users reset successfully',
      resetUsers: resetEmails,
    });
  } catch (error) {
    next(error);
  }
});

// @desc    Refresh cached live jobs for configured domains via cron / webhook
// @route   POST /api/admin/refresh-jobs
// @access  Protected by x-cron-secret header (disabled if CRON_SECRET is unset)
router.post(
  '/refresh-jobs',
  requireCronSecret,
  validate({ query: adminRefreshJobsQuerySchema }),
  async (req, res, next) => {
    try {
      const requestedDomain = req.query.domain;
      const domains = requestedDomain ? [requestedDomain] : ['mern', 'data_analyst'];

      const results = [];
      for (const domainKey of domains) {
        const outcome = await refreshLiveJobsForDomain(domainKey);
        results.push({
          domain: outcome.domain,
          rawCount: outcome.rawCount,
          storedCount: outcome.storedCount,
          fetchedAt: outcome.fetchedAt,
          errors: outcome.errors,
        });
      }

      return res.json({
        success: true,
        message: 'Live jobs refresh completed',
        results,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

