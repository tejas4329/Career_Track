import express from 'express';
import { getSettings, updateSettings, resetDemoData } from '../controllers/settingsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { updateSettingsBodySchema } from '../validators/schemas.js';
import {
  settingsUpdateLimiter,
  passwordChangeLimiter,
  demoResetLimiter,
} from '../middleware/rateLimiters.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getSettings)
  .put(
    settingsUpdateLimiter,
    passwordChangeLimiter,
    validate({ body: updateSettingsBodySchema }),
    updateSettings
  );

router.post('/reset-demo', demoResetLimiter, resetDemoData);

export default router;
