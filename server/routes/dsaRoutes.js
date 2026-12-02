import express from 'express';
import {
  getDSAProblems,
  createDSAProblem,
  getDSAProblemById,
  updateDSAProblem,
  deleteDSAProblem,
} from '../controllers/dsaController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  dsaQuerySchema,
  createDsaBodySchema,
  updateDsaBodySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(validate({ query: dsaQuerySchema }), getDSAProblems)
  .post(validate({ body: createDsaBodySchema }), createDSAProblem);

router.route('/:id')
  .get(validate({ params: idParamSchema }), getDSAProblemById)
  .put(validate({ params: idParamSchema, body: updateDsaBodySchema }), updateDSAProblem)
  .delete(validate({ params: idParamSchema }), deleteDSAProblem);

export default router;
