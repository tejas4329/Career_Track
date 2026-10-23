import express from 'express';
import { getReadiness, getReadinessHistory } from '../controllers/readinessController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getReadiness);
router.get('/history', getReadinessHistory);

export default router;
