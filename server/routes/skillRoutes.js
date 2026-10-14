import express from 'express';
import { getSkills, updateSelfRating } from '../controllers/skillController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getSkills);
router.post('/self-rating', updateSelfRating);

export default router;
