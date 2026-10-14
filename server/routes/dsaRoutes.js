import express from 'express';
import {
  getDSAProblems,
  createDSAProblem,
  getDSAProblemById,
  updateDSAProblem,
  deleteDSAProblem,
} from '../controllers/dsaController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Apply protect middleware to all DSA routes
router.use(protect);

router.route('/')
  .get(getDSAProblems)
  .post(createDSAProblem);

router.route('/:id')
  .get(getDSAProblemById)
  .put(updateDSAProblem)
  .delete(deleteDSAProblem);

export default router;
