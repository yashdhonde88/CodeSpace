import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { Invitation } from '../../models/Invitation.js';
import { Project, type IProject } from '../../models/Project.js';
import type { IUser } from '../../models/User.js';
import type { CollaboratorRole } from '../../types/domain.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateOpaqueToken, hashToken } from '../../utils/tokens.js';

export type CollaborationBroadcastFn = (
  projectId: string,
  event: string,
  payload: Record<string, unknown>
) => void;

let collabBroadcaster: CollaborationBroadcastFn | null = null;

export function registerCollaborationBroadcaster(fn: CollaborationBroadcastFn): void {
  collabBroadcaster = fn;
}

export async function createWorkspaceInvitation(
  project: IProject,
  inviter: IUser,
  input: { email?: string; role: CollaboratorRole }
) {
  const targetEmail = input.email || '*';

  if (targetEmail !== '*' && targetEmail === inviter.email) {
    throw ApiError.badRequest('You cannot invite yourself to your own workspace');
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await Invitation.create({
    projectId: project._id,
    invitedBy: inviter._id,
    email: targetEmail,
    role: input.role,
    tokenHash,
    expiresAt,
  });

  const primaryClientUrl = env.CLIENT_URL.split(',')[0].trim().replace(/\/+$/, '');
  const inviteUrl = `${primaryClientUrl}/invite/${rawToken}`;

  return {
    invitation,
    token: rawToken,
    inviteUrl,
  };
}

export async function listProjectInvitations(projectId: mongoose.Types.ObjectId) {
  return Invitation.find({
    projectId,
    acceptedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .populate('invitedBy', 'name email');
}

export async function revokeInvitation(
  projectId: mongoose.Types.ObjectId,
  invitationId: string
): Promise<void> {
  if (!mongoose.isValidObjectId(invitationId)) {
    throw ApiError.badRequest('Invalid invitation ID');
  }
  const deleted = await Invitation.findOneAndDelete({
    _id: invitationId,
    projectId,
  });
  if (!deleted) {
    throw ApiError.notFound('Invitation not found');
  }
}

export async function getProjectCollaborators(project: IProject) {
  const populated = await Project.findById(project._id)
    .populate('owner', 'name email avatar')
    .populate('collaborators.user', 'name email avatar');

  if (!populated) {
    throw ApiError.notFound('Project not found');
  }

  return {
    owner: populated.owner,
    collaborators: populated.collaborators,
  };
}

export async function updateCollaboratorRole(
  project: IProject,
  targetUserId: string,
  role: CollaboratorRole
) {
  if (!mongoose.isValidObjectId(targetUserId)) {
    throw ApiError.badRequest('Invalid user ID');
  }

  if (project.owner.toString() === targetUserId) {
    throw ApiError.badRequest('Cannot change the workspace owner role');
  }

  const collab = project.collaborators.find(
    (c) => c.user.toString() === targetUserId
  );
  if (!collab) {
    throw ApiError.notFound('Collaborator not found in this workspace');
  }

  collab.role = role;
  await project.save();

  collabBroadcaster?.(project._id.toString(), 'notification:new', {
    type: 'role_updated',
    message: `A collaborator's permission was updated to ${role}`,
    userId: targetUserId,
    role,
  });

  return getProjectCollaborators(project);
}

export async function removeProjectCollaborator(
  project: IProject,
  requesterId: string,
  targetUserId: string
) {
  if (!mongoose.isValidObjectId(targetUserId)) {
    throw ApiError.badRequest('Invalid user ID');
  }

  if (project.owner.toString() === targetUserId) {
    throw ApiError.badRequest('Cannot remove the workspace owner');
  }

  const isOwner = project.owner.toString() === requesterId;
  const isSelfLeaving = requesterId === targetUserId;
  if (!isOwner && !isSelfLeaving) {
    throw ApiError.forbidden('Only the owner can remove other collaborators');
  }

  const beforeLen = project.collaborators.length;
  project.collaborators = project.collaborators.filter(
    (c) => c.user.toString() !== targetUserId
  );

  if (project.collaborators.length === beforeLen) {
    throw ApiError.notFound('Collaborator not found in this workspace');
  }

  await project.save();

  collabBroadcaster?.(project._id.toString(), 'notification:new', {
    type: 'collaborator_removed',
    message: 'A collaborator left or was removed from the workspace',
    userId: targetUserId,
  });

  return getProjectCollaborators(project);
}

export async function previewInvitationToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const invitation = await Invitation.findOne({ tokenHash })
    .populate('projectId', 'name description language visibility')
    .populate('invitedBy', 'name email avatar');

  if (!invitation) {
    throw ApiError.notFound('Invitation link is invalid or was revoked');
  }

  const expired = invitation.expiresAt.getTime() <= Date.now();
  return {
    invitation: {
      _id: invitation._id,
      project: invitation.projectId,
      invitedBy: invitation.invitedBy,
      role: invitation.role,
      emailRestricted: invitation.email !== '*',
      email: invitation.email === '*' ? null : invitation.email,
      expired,
      accepted: Boolean(invitation.acceptedAt),
      expiresAt: invitation.expiresAt,
    },
  };
}

export async function acceptInvitationToken(rawToken: string, user: IUser) {
  const tokenHash = hashToken(rawToken);
  const invitation = await Invitation.findOne({ tokenHash });

  if (!invitation) {
    throw ApiError.notFound('Invitation link is invalid or was revoked');
  }

  if (invitation.expiresAt.getTime() <= Date.now()) {
    throw ApiError.badRequest('This invitation link has expired');
  }

  const project = await Project.findById(invitation.projectId);
  if (!project) {
    throw ApiError.notFound('Target workspace no longer exists');
  }

  const userIdStr = user._id.toString();
  if (project.owner.toString() === userIdStr) {
    return { project, role: 'owner' as const };
  }

  const existingCollab = project.collaborators.find(
    (c) => c.user.toString() === userIdStr
  );

  if (invitation.acceptedAt && !existingCollab) {
    throw ApiError.conflict('This invitation has already been accepted');
  }

  if (invitation.email !== '*' && invitation.email !== user.email.toLowerCase()) {
    throw ApiError.forbidden('This invitation was issued for a different email address');
  }

  if (existingCollab) {
    existingCollab.role = invitation.role;
  } else {
    project.collaborators.push({
      user: user._id,
      role: invitation.role,
      addedAt: new Date(),
    });
  }

  if (!invitation.acceptedAt) {
    invitation.acceptedAt = new Date();
  }

  await Promise.all([project.save(), invitation.save()]);

  collabBroadcaster?.(project._id.toString(), 'notification:new', {
    type: 'collaborator_joined',
    message: `${user.name} joined the workspace as ${invitation.role}`,
  });

  return { project, role: invitation.role };
}
