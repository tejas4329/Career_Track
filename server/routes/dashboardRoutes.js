import express from 'express';
import { getDashboardData } from '../controllers/dashboardController.js';
import { getRecentActivities, getDSAHeatmap } from '../controllers/activityController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { activityQuerySchema } from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.get('/', getDashboardData);
router.get('/activity', validate({ query: activityQuerySchema }), getRecentActivities);
router.get('/heatmap', getDSAHeatmap);

export default router;
