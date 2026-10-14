import express from 'express';
import {
  getProfile,
  updateProfile,
  addCertification,
  updateCertification,
  deleteCertification,
} from '../controllers/profileController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all profile routes
router.use(protect);

router.route('/')
  .get(getProfile)
  .put(updateProfile);

// Embedded Certifications
router.route('/certifications')
  .post(addCertification);

router.route('/certifications/:certId')
  .put(updateCertification)
  .delete(deleteCertification);

export default router;
