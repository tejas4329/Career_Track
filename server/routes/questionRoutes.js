import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getQuestions, updateQuestionProgress } from '../controllers/interviewController.js';

const router = express.Router();

router.use(protect);

router.get('/', getQuestions);
router.patch('/:id/progress', updateQuestionProgress);

export default router;

