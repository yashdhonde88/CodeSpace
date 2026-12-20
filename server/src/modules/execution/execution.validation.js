import { z } from 'zod';
export const executeCodeSchema = z.object({
    projectId: z.string().trim().min(1, 'Project ID is required'),
    language: z.enum(['javascript', 'typescript', 'python', 'cpp']),
    sourceCode: z
        .string()
        .min(1, 'Source code cannot be empty')
        .max(500_000, 'Source code exceeds maximum size limit (500KB)'),
    stdin: z.string().max(65_536, 'Standard input exceeds 64KB limit').optional().default(''),
});
export const executionHistoryQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(15),
});
