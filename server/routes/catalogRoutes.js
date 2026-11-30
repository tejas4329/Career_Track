import express from 'express';
import { getCatalog, updateCatalogProgress } from '../controllers/catalogController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getCatalog);
router.patch('/:id/progress', updateCatalogProgress);

export default router;

