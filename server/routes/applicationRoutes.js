import express from 'express';
import {
  getApplications,
  createApplication,
  getApplicationById,
  updateApplication,
  deleteApplication,
  addInterviewRound,
  updateInterviewRound,
  deleteInterviewRound,
} from '../controllers/applicationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  roundParamsSchema,
  applicationQuerySchema,
  createApplicationBodySchema,
  updateApplicationBodySchema,
  createRoundBodySchema,
  updateRoundBodySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(validate({ query: applicationQuerySchema }), getApplications)
  .post(validate({ body: createApplicationBodySchema }), createApplication);

router.route('/:id')
  .get(validate({ params: idParamSchema }), getApplicationById)
  .put(validate({ params: idParamSchema, body: updateApplicationBodySchema }), updateApplication)
  .delete(validate({ params: idParamSchema }), deleteApplication);

// Nested Interview Rounds
router.route('/:id/rounds')
  .post(validate({ params: idParamSchema, body: createRoundBodySchema }), addInterviewRound);

router.route('/:id/rounds/:roundId')
  .put(validate({ params: roundParamsSchema, body: updateRoundBodySchema }), updateInterviewRound)
  .delete(validate({ params: roundParamsSchema }), deleteInterviewRound);

export default router;
