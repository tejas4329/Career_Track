import express from 'express';
import {
  getGoals,
  createGoal,
  updateGoal,
  repeatGoal,
  deleteGoal,
} from '../controllers/goalController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getGoals)
  .post(createGoal);

router.post('/:id/repeat', repeatGoal);

router.route('/:id')
  .put(updateGoal)
  .delete(deleteGoal);

export default router;
