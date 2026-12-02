import express from 'express';
import {
  getCatalogJobs,
  saveCatalogJob,
  reportBrokenCatalogJob,
  getLiveJobs,
  saveLiveJob,
} from '../controllers/jobController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  catalogJobsQuerySchema,
  liveJobsQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.get('/catalog', validate({ query: catalogJobsQuerySchema }), getCatalogJobs);
router.post('/catalog/:id/save', validate({ params: idParamSchema }), saveCatalogJob);
router.post('/catalog/:id/report-broken', validate({ params: idParamSchema }), reportBrokenCatalogJob);

router.get('/live', validate({ query: liveJobsQuerySchema }), getLiveJobs);
router.post('/live/:id/save', validate({ params: idParamSchema }), saveLiveJob);

export default router;
