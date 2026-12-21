import express from 'express';
import {
  getResumes,
  createResume,
  updateResume,
  setDefaultResume,
  deleteResume,
  serveResumeFile,
  analyzeResume,
  getResumeAnalyses,
  deleteResumeAnalysis,
} from '../controllers/resumeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  resumeQuerySchema,
  createResumeBodySchema,
  updateResumeBodySchema,
  analyzeResumeBodySchema,
  resumeAnalysesQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.get('/analyses', validate({ query: resumeAnalysesQuerySchema }), getResumeAnalyses);
router.delete('/analyses/:analysisId', deleteResumeAnalysis);

router.route('/').get(validate({ query: resumeQuerySchema }), getResumes).post(validate({ body: createResumeBodySchema }), createResume);
router.route('/:id').put(validate({ body: updateResumeBodySchema }), updateResume).delete(deleteResume);
router.patch('/:id/default', setDefaultResume);
router.get('/:id/file', serveResumeFile);
router.post('/:id/analyze', validate({ body: analyzeResumeBodySchema }), analyzeResume);

export default router;
