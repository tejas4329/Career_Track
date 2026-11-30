import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  startMockTest,
  startDailyFive,
  getMockState,
  autosaveMockAnswer,
  submitMockTest,
} from '../controllers/mockController.js';

const router = express.Router();

router.use(protect);

router.post('/', startMockTest);
router.post('/daily-five', startDailyFive);
router.get('/:id/state', getMockState);
router.patch('/:id/answer', autosaveMockAnswer);
router.post('/:id/submit', submitMockTest);

export default router;

