import express from 'express';
import {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { registerBodySchema, loginBodySchema } from '../validators/schemas.js';

const router = express.Router();

router.post('/register', validate({ body: registerBodySchema }), registerUser);
router.post('/login', validate({ body: loginBodySchema }), loginUser);
router.post('/logout', logoutUser);
router.get('/me', protect, getMe);

export default router;
