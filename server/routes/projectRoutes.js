import express from 'express';
import {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
} from '../controllers/projectController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  projectQuerySchema,
  createProjectBodySchema,
  updateProjectBodySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(validate({ query: projectQuerySchema }), getProjects)
  .post(validate({ body: createProjectBodySchema }), createProject);

router.route('/:id')
  .get(validate({ params: idParamSchema }), getProjectById)
  .put(validate({ params: idParamSchema, body: updateProjectBodySchema }), updateProject)
  .delete(validate({ params: idParamSchema }), deleteProject);

export default router;
