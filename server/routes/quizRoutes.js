import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { startQuiz, submitQuiz } from '../controllers/interviewController.js';

const router = express.Router();

router.use(protect);

router.post('/', startQuiz);
router.post('/:id/submit', submitQuiz);

export default router;

