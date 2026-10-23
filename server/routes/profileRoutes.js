import express from 'express';
import {
  getProfile,
  updateProfile,
  addCertification,
  updateCertification,
  deleteCertification,
  getDomainsConfig,
} from '../controllers/profileController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public domain configuration route
router.get('/domains', getDomainsConfig);

// Protect all other profile routes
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
