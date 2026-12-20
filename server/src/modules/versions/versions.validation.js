import { z } from 'zod';
export const createVersionSchema = z.object({
    message: z
        .string()
        .trim()
        .max(200, 'Version message must be at most 200 characters')
        .optional()
        .default('Manual snapshot'),
    content: z.string().max(2_000_000).optional(),
});
