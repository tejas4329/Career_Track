import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  startQuizBodySchema,
  submitQuizBodySchema,
} from '../validators/schemas.js';
import { startQuiz, submitQuiz } from '../controllers/interviewController.js';

const router = express.Router();

router.use(protect);

router.post('/', validate({ body: startQuizBodySchema }), startQuiz);
router.post('/:id/submit', validate({ params: idParamSchema, body: submitQuizBodySchema }), submitQuiz);

export default router;
