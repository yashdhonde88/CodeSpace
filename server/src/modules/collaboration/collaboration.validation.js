import { z } from 'zod';
import { COLLABORATOR_ROLES } from '../../constants/domain.js';
export const createInvitationSchema = z.object({
    email: z
        .string()
        .trim()
        .email('Please provide a valid email address')
        .toLowerCase()
        .optional(),
    role: z.enum(COLLABORATOR_ROLES).default('editor'),
});
export const updateCollaboratorRoleSchema = z.object({
    role: z.enum(COLLABORATOR_ROLES),
});
