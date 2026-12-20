import { z } from 'zod';
export const createFileSchema = z.object({
    path: z.string().trim().min(1, 'File path is required').max(512),
    type: z.enum(['file', 'folder']).default('file'),
    content: z.string().max(2_000_000).optional().default(''),
});
export const updateFileSchema = z.object({
    content: z.string().max(2_000_000),
});
export const renameFileSchema = z.object({
    newPath: z.string().trim().min(1, 'New path or name is required').max(512),
});
