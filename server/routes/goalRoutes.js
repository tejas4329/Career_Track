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
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createGoalBodySchema,
  updateGoalBodySchema,
  goalWeekQuerySchema,
  goalTemplatesQuerySchema,
  acceptGoalPlanBodySchema,
  completeTaskGoalBodySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

// Static plan, templates, and summary routes MUST appear before /:id
router.get('/plan', validate({ query: goalWeekQuerySchema }), getGoalPlan);
router.post('/plan/accept', validate({ body: acceptGoalPlanBodySchema }), acceptGoalPlan);
router.get('/templates', validate({ query: goalTemplatesQuerySchema }), getGoalTemplates);
router.get('/summary', validate({ query: goalWeekQuerySchema }), getGoalSummary);

router.route('/')
  .get(getGoals)
  .post(validate({ body: createGoalBodySchema }), createGoal);

router.post('/:id/repeat', validate({ params: idParamSchema }), repeatGoal);
router.post(
  '/:id/complete',
  validate({ params: idParamSchema, body: completeTaskGoalBodySchema }),
  completeTaskGoal
);

router.route('/:id')
  .put(validate({ params: idParamSchema, body: updateGoalBodySchema }), updateGoal)
  .delete(validate({ params: idParamSchema }), deleteGoal);

export default router;
