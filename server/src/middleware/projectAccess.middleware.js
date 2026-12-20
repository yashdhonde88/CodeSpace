import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
const ROLE_WEIGHT = {
    viewer: 1,
    editor: 2,
    owner: 3,
};
function extractObjectId(ref) {
    if (typeof ref === 'string')
        return ref;
    if (typeof ref === 'object' && ref !== null && '_id' in ref && ref._id)
        return ref._id.toString();
    return ref.toString();
}
export function getEffectiveProjectRole(project, userId) {
    if (userId) {
        const ownerId = extractObjectId(project.owner);
        if (ownerId === userId) {
            return 'owner';
        }
        const collab = project.collaborators.find((c) => {
            const collabId = extractObjectId(c.user);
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
export function hasRequiredRole(actualRole, minRole) {
    if (!actualRole)
        return false;
    return ROLE_WEIGHT[actualRole] >= ROLE_WEIGHT[minRole];
}
export function requireProjectAccess(minRole = 'viewer', paramKey = 'id') {
    return async (req, _res, next) => {
        try {
            const rawId = paramKey === 'body'
                ? req.body?.projectId
                : req.params[paramKey];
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
                return next(userId
                    ? ApiError.forbidden('You do not have access to this workspace')
                    : ApiError.unauthorized('Authentication required to access this workspace'));
            }
            if (!hasRequiredRole(role, minRole)) {
                return next(ApiError.forbidden(`Requires ${minRole} permission for this workspace`));
            }
            req.project = project;
            req.projectRole = role;
            next();
        }
        catch (error) {
            next(error);
        }
    };
}
