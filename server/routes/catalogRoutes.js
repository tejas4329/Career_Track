import express from 'express';
import { getCatalog, updateCatalogProgress } from '../controllers/catalogController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  catalogQuerySchema,
  catalogProgressBodySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.get('/', validate({ query: catalogQuerySchema }), getCatalog);
router.patch(
  '/:id/progress',
  validate({ params: idParamSchema, body: catalogProgressBodySchema }),
  updateCatalogProgress
);

export default router;
