import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  startMockBodySchema,
  autosaveMockAnswerSchema,
  submitMockBodySchema,
} from '../validators/schemas.js';
import {
  startMockTest,
  startDailyFive,
  getMockState,
  autosaveMockAnswer,
  submitMockTest,
} from '../controllers/mockController.js';

const router = express.Router();

router.use(protect);

router.post('/', validate({ body: startMockBodySchema }), startMockTest);
router.post('/daily-five', startDailyFive);
router.get('/:id/state', validate({ params: idParamSchema }), getMockState);
router.patch(
  '/:id/answer',
  validate({ params: idParamSchema, body: autosaveMockAnswerSchema }),
  autosaveMockAnswer
);
router.post(
  '/:id/submit',
  validate({ params: idParamSchema, body: submitMockBodySchema }),
  submitMockTest
);

export default router;
