import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { requireProjectAccess } from '../../middleware/projectAccess.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createProjectFile,
  deleteFileById,
  getFileById,
  getProjectFiles,
  renameFileById,
  updateFileById,
} from './files.controller.js';
import {
  createFileSchema,
  renameFileSchema,
  updateFileSchema,
} from './files.validation.js';
import {
  createVersion,
  getVersions,
  restoreVersion,
} from '../versions/versions.controller.js';
import { createVersionSchema } from '../versions/versions.validation.js';

export const projectFilesRouter = Router({ mergeParams: true });

projectFilesRouter.get(
  '/',
  optionalAuth,
  requireProjectAccess('viewer', 'id'),
  getProjectFiles
);

projectFilesRouter.post(
  '/',
  requireAuth,
  requireProjectAccess('editor', 'id'),
  validate({ body: createFileSchema }),
  createProjectFile
);

export const filesRouter = Router();

filesRouter.get('/:id', optionalAuth, getFileById);
filesRouter.patch('/:id', requireAuth, validate({ body: updateFileSchema }), updateFileById);
filesRouter.patch(
  '/:id/rename',
  requireAuth,
  validate({ body: renameFileSchema }),
  renameFileById
);
filesRouter.delete('/:id', requireAuth, deleteFileById);
filesRouter.get('/:id/versions', optionalAuth, getVersions);
filesRouter.post(
  '/:id/versions',
  requireAuth,
  validate({ body: createVersionSchema }),
  createVersion
);
filesRouter.post('/:id/versions/:versionId/restore', requireAuth, restoreVersion);
