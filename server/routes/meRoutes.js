import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { deleteMeBodySchema, updateProfileBodySchema } from '../validators/schemas.js';
import { exportMyData, deleteMyAccount } from '../controllers/meController.js';
import { updateProfile } from '../controllers/profileController.js';
import {
  profileEmailUpdateLimiter,
  accountDeleteLimiter,
} from '../middleware/rateLimiters.js';

const router = express.Router();

router.use(protect);

router.patch(
  '/',
  profileEmailUpdateLimiter,
  validate({ body: updateProfileBodySchema }),
  updateProfile
);
router.get('/export', exportMyData);
router.delete(
  '/',
  accountDeleteLimiter,
  validate({ body: deleteMeBodySchema }),
  deleteMyAccount
);

export default router;

