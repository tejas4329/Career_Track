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

const router = express.Router();

// Protect all application routes
router.use(protect);

router.route('/')
  .get(getApplications)
  .post(createApplication);

router.route('/:id')
  .get(getApplicationById)
  .put(updateApplication)
  .delete(deleteApplication);

// Nested Interview Rounds
router.route('/:id/rounds')
  .post(addInterviewRound);

router.route('/:id/rounds/:roundId')
  .put(updateInterviewRound)
  .delete(deleteInterviewRound);

export default router;
