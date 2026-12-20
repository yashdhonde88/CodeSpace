import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { requireProjectAccess } from '../../middleware/projectAccess.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createProject,
  deleteProject,
  getProjectById,
  getProjects,
  updateProject,
} from './projects.controller.js';
import {
  createProjectSchema,
  listProjectsQuerySchema,
  updateProjectSchema,
} from './projects.validation.js';

const router = Router();

router.post('/', requireAuth, validate({ body: createProjectSchema }), createProject);
router.get('/', requireAuth, validate({ query: listProjectsQuerySchema }), getProjects);
router.get('/:id', optionalAuth, requireProjectAccess('viewer', 'id'), getProjectById);
router.patch(
  '/:id',
  requireAuth,
  requireProjectAccess('owner', 'id'),
  validate({ body: updateProjectSchema }),
  updateProject
);
router.delete('/:id', requireAuth, requireProjectAccess('owner', 'id'), deleteProject);

export default router;
