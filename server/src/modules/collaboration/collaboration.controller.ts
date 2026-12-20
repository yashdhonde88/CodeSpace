import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  acceptInvitationToken,
  createWorkspaceInvitation,
  getProjectCollaborators,
  listProjectInvitations,
  previewInvitationToken,
  removeProjectCollaborator,
  revokeInvitation,
  updateCollaboratorRole,
} from './collaboration.service.js';

export const createInvitation = asyncHandler(async (req: Request, res: Response) => {
  const result = await createWorkspaceInvitation(req.project!, req.user!, req.body);
  sendSuccess(res, result, 201, 'Invitation created');
});

export const getInvitations = asyncHandler(async (req: Request, res: Response) => {
  const invitations = await listProjectInvitations(req.project!._id);
  sendSuccess(res, { invitations });
});

export const deleteInvitation = asyncHandler(async (req: Request, res: Response) => {
  await revokeInvitation(req.project!._id, req.params.invitationId);
  sendSuccess(res, { revoked: true }, 200, 'Invitation revoked');
});

export const getCollaborators = asyncHandler(async (req: Request, res: Response) => {
  const result = await getProjectCollaborators(req.project!);
  sendSuccess(res, result);
});

export const patchCollaboratorRole = asyncHandler(async (req: Request, res: Response) => {
  const result = await updateCollaboratorRole(
    req.project!,
    req.params.userId,
    req.body.role
  );
  sendSuccess(res, result, 200, 'Collaborator role updated');
});

export const deleteCollaborator = asyncHandler(async (req: Request, res: Response) => {
  const result = await removeProjectCollaborator(
    req.project!,
    req.user!._id.toString(),
    req.params.userId
  );
  sendSuccess(res, result, 200, 'Collaborator removed');
});

export const previewInvitation = asyncHandler(async (req: Request, res: Response) => {
  const data = await previewInvitationToken(req.params.token);
  sendSuccess(res, data);
});

export const acceptInvitation = asyncHandler(async (req: Request, res: Response) => {
  const result = await acceptInvitationToken(req.params.token, req.user!);
  sendSuccess(res, result, 200, 'Invitation accepted');
});
