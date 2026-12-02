import express from 'express';
import { getSkills, updateSelfRating } from '../controllers/skillController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { skillRatingBodySchema } from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.get('/', getSkills);
router.post('/self-rating', validate({ body: skillRatingBodySchema }), updateSelfRating);

export default router;
