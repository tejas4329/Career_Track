import express from 'express';
import { getRecentActivities } from '../controllers/activityController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

// GET /api/activity?limit=10  — newest first, max 50
router.get('/', getRecentActivities);

export default router;
