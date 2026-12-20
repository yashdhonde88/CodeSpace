import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { requireProjectAccess } from '../../middleware/projectAccess.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  acceptInvitation,
  createInvitation,
  deleteCollaborator,
  deleteInvitation,
  getCollaborators,
  getInvitations,
  patchCollaboratorRole,
  previewInvitation,
} from './collaboration.controller.js';
import {
  createInvitationSchema,
  updateCollaboratorRoleSchema,
} from './collaboration.validation.js';

export const projectCollaborationRouter = Router({ mergeParams: true });

projectCollaborationRouter.post(
  '/invitations',
  requireAuth,
  requireProjectAccess('owner', 'id'),
  validate({ body: createInvitationSchema }),
  createInvitation
);

projectCollaborationRouter.get(
  '/invitations',
  requireAuth,
  requireProjectAccess('owner', 'id'),
  getInvitations
);

projectCollaborationRouter.delete(
  '/invitations/:invitationId',
  requireAuth,
  requireProjectAccess('owner', 'id'),
  deleteInvitation
);

projectCollaborationRouter.get(
  '/collaborators',
  optionalAuth,
  requireProjectAccess('viewer', 'id'),
  getCollaborators
);

projectCollaborationRouter.patch(
  '/collaborators/:userId',
  requireAuth,
  requireProjectAccess('owner', 'id'),
  validate({ body: updateCollaboratorRoleSchema }),
  patchCollaboratorRole
);

projectCollaborationRouter.delete(
  '/collaborators/:userId',
  requireAuth,
  requireProjectAccess('viewer', 'id'),
  deleteCollaborator
);

export const invitationsRouter = Router();

invitationsRouter.get('/:token', optionalAuth, previewInvitation);
invitationsRouter.post('/:token/accept', requireAuth, acceptInvitation);
