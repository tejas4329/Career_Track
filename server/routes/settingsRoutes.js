import express from 'express';
import { getSettings, updateSettings, resetDemoData } from '../controllers/settingsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getSettings)
  .put(updateSettings);

router.post('/reset-demo', resetDemoData);

export default router;
