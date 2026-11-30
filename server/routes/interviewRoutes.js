import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getInterviewSummary, getInterviewTrend } from '../controllers/interviewController.js';

const router = express.Router();

router.use(protect);

router.get('/summary', getInterviewSummary);
router.get('/trend', getInterviewTrend);

export default router;

