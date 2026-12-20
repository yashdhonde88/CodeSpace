import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Project, type IProject } from '../models/Project.js';
import type { ProjectRole } from '../types/domain.js';
import { ApiError } from '../utils/ApiError.js';

declare global {
  namespace Express {
    interface Request {
      project?: IProject;
      projectRole?: ProjectRole;
    }
  }
}

const ROLE_WEIGHT: Record<ProjectRole, number> = {
  viewer: 1,
  editor: 2,
  owner: 3,
};

function extractObjectId(
  ref: mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId } | string
): string {
  if (typeof ref === 'string') return ref;
  if ('_id' in ref && ref._id) return ref._id.toString();
  return ref.toString();
}

export function getEffectiveProjectRole(
  project: IProject,
  userId?: string | null
): ProjectRole | null {
  if (userId) {
    const ownerId = extractObjectId(
      project.owner as unknown as mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId }
    );

    if (ownerId === userId) {
      return 'owner';
    }

    const collab = project.collaborators.find((c) => {
      const collabId = extractObjectId(
        c.user as unknown as mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId }
      );
      return collabId === userId;
    });

    if (collab) {
      return collab.role;
    }
  }

  if (project.visibility === 'public') {
    return 'viewer';
  }

  return null;
}

export function hasRequiredRole(
  actualRole: ProjectRole | null,
  minRole: ProjectRole
): boolean {
  if (!actualRole) return false;
  return ROLE_WEIGHT[actualRole] >= ROLE_WEIGHT[minRole];
}

export function requireProjectAccess(
  minRole: ProjectRole = 'viewer',
  paramKey: 'id' | 'projectId' | 'body' = 'id'
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawId =
        paramKey === 'body'
          ? (req.body?.projectId as string | undefined)
          : (req.params[paramKey] as string | undefined);

      if (!rawId || !mongoose.isValidObjectId(rawId)) {
        return next(ApiError.badRequest('Invalid project ID'));
      }

      const project = await Project.findById(rawId);
      if (!project) {
        return next(ApiError.notFound('Project not found'));
      }

      const userId = req.user?._id.toString() ?? null;
      const role = getEffectiveProjectRole(project, userId);

      if (!role) {
        return next(
          userId
            ? ApiError.forbidden('You do not have access to this workspace')
            : ApiError.unauthorized('Authentication required to access this workspace')
        );
      }

      if (!hasRequiredRole(role, minRole)) {
        return next(
          ApiError.forbidden(`Requires ${minRole} permission for this workspace`)
        );
      }

      req.project = project;
      req.projectRole = role;
      next();
    } catch (error) {
      next(error);
    }
  };
}
