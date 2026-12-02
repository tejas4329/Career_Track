import express from 'express';
import { getReadiness, getReadinessHistory } from '../controllers/readinessController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { readinessHistoryQuerySchema } from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.get('/', getReadiness);
router.get('/history', validate({ query: readinessHistoryQuerySchema }), getReadinessHistory);

export default router;
