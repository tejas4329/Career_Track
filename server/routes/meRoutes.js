import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { deleteMeBodySchema, updateProfileBodySchema } from '../validators/schemas.js';
import { exportMyData, deleteMyAccount } from '../controllers/meController.js';
import { updateProfile } from '../controllers/profileController.js';

const router = express.Router();

router.use(protect);

router.patch('/', validate({ body: updateProfileBodySchema }), updateProfile);
router.get('/export', exportMyData);
router.delete('/', validate({ body: deleteMeBodySchema }), deleteMyAccount);

export default router;

