import express from 'express';
import { getSettings, updateSettings, resetDemoData } from '../controllers/settingsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { updateSettingsBodySchema } from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getSettings)
  .put(validate({ body: updateSettingsBodySchema }), updateSettings);

router.post('/reset-demo', resetDemoData);

export default router;
