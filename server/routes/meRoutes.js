import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { deleteMeBodySchema } from '../validators/schemas.js';
import { exportMyData, deleteMyAccount } from '../controllers/meController.js';

const router = express.Router();

router.use(protect);

router.get('/export', exportMyData);
router.delete('/', validate({ body: deleteMeBodySchema }), deleteMyAccount);

export default router;

