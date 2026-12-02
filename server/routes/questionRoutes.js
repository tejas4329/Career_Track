import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  questionsQuerySchema,
  questionProgressPatchSchema,
} from '../validators/schemas.js';
import { getQuestions, updateQuestionProgress } from '../controllers/interviewController.js';

const router = express.Router();

router.use(protect);

router.get('/', validate({ query: questionsQuerySchema }), getQuestions);
router.patch(
  '/:id/progress',
  validate({ params: idParamSchema, body: questionProgressPatchSchema }),
  updateQuestionProgress
);

export default router;
