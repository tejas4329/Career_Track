import express from 'express';
import {
  getGoals,
  createGoal,
  updateGoal,
  repeatGoal,
  deleteGoal,
  getGoalPlan,
  acceptGoalPlan,
  completeTaskGoal,
  getGoalTemplates,
  getGoalSummary,
} from '../controllers/goalController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

// Static plan, templates, and summary routes MUST appear before /:id
router.get('/plan', getGoalPlan);
router.post('/plan/accept', acceptGoalPlan);
router.get('/templates', getGoalTemplates);
router.get('/summary', getGoalSummary);

router.route('/')
  .get(getGoals)
  .post(createGoal);

router.post('/:id/repeat', repeatGoal);
router.post('/:id/complete', completeTaskGoal);

router.route('/:id')
  .put(updateGoal)
  .delete(deleteGoal);

export default router;
