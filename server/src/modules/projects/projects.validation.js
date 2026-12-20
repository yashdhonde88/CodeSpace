import { z } from 'zod';
import { PROJECT_VISIBILITIES, SUPPORTED_LANGUAGES } from '../../constants/domain.js';
export const createProjectSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, 'Project name is required')
        .max(80, 'Project name must be at most 80 characters'),
    description: z
        .string()
        .trim()
        .max(500, 'Description must be at most 500 characters')
        .optional()
        .default(''),
    language: z.enum(SUPPORTED_LANGUAGES).default('javascript'),
    visibility: z.enum(PROJECT_VISIBILITIES).default('private'),
    templateId: z.string().trim().max(64).optional(),
});
export const updateProjectSchema = z
    .object({
    name: z
        .string()
        .trim()
        .min(1, 'Project name cannot be empty')
        .max(80, 'Project name must be at most 80 characters')
        .optional(),
    description: z
        .string()
        .trim()
        .max(500, 'Description must be at most 500 characters')
        .optional(),
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
    visibility: z.enum(PROJECT_VISIBILITIES).optional(),
})
    .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
});
export const listProjectsQuerySchema = z.object({
    search: z.string().trim().max(100).optional(),
    language: z.enum(['all', ...SUPPORTED_LANGUAGES]).optional().default('all'),
    filter: z.enum(['all', 'owned', 'shared', 'recent']).optional().default('all'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
});
