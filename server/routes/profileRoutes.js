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
import { validate } from '../middleware/validate.js';
import { profileEmailUpdateLimiter } from '../middleware/rateLimiters.js';
import {
  updateProfileBodySchema,
  createCertBodySchema,
  updateCertBodySchema,
  certParamsSchema,
} from '../validators/schemas.js';

const router = express.Router();

// Public domain configuration route
router.get('/domains', getDomainsConfig);

// Protect all other profile routes
router.use(protect);

router.route('/')
  .get(getProfile)
  .put(
    profileEmailUpdateLimiter,
    validate({ body: updateProfileBodySchema }),
    updateProfile
  );

// Embedded Certifications
router.route('/certifications')
  .post(validate({ body: createCertBodySchema }), addCertification);

router.route('/certifications/:certId')
  .put(validate({ params: certParamsSchema, body: updateCertBodySchema }), updateCertification)
  .delete(validate({ params: certParamsSchema }), deleteCertification);

export default router;
