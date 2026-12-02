import express from 'express';
import { getRecentActivities } from '../controllers/activityController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { activityQuerySchema } from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

// GET /api/activity?limit=10  — newest first, max 50
router.get('/', validate({ query: activityQuerySchema }), getRecentActivities);

export default router;
