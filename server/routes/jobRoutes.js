import express from 'express';
import {
  getCatalogJobs,
  saveCatalogJob,
  reportBrokenCatalogJob,
  getLiveJobs,
  saveLiveJob,
} from '../controllers/jobController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/catalog', getCatalogJobs);
router.post('/catalog/:id/save', saveCatalogJob);
router.post('/catalog/:id/report-broken', reportBrokenCatalogJob);

router.get('/live', getLiveJobs);
router.post('/live/:id/save', saveLiveJob);

export default router;

