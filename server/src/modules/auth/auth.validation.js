import { z } from 'zod';
import { EDITOR_THEMES, SUPPORTED_LANGUAGES } from '../../constants/domain.js';
export const registerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(60, 'Name must be at most 60 characters'),
    email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
    password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .max(128, 'Password must be at most 128 characters'),
});
export const loginSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
});
export const updateProfileSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(60, 'Name must be at most 60 characters')
        .optional(),
    avatar: z
        .string()
        .trim()
        .max(500)
        .refine((val) => val === '' ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        val.startsWith('preset:'), 'Avatar must be a valid HTTP(S) URL or preset identifier')
        .optional(),
    preferences: z
        .object({
        editorTheme: z.enum(EDITOR_THEMES).optional(),
        fontSize: z.number().int().min(11).max(24).optional(),
        tabSize: z.union([z.literal(2), z.literal(4), z.literal(8)]).optional(),
        defaultLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
        wordWrap: z.boolean().optional(),
        minimap: z.boolean().optional(),
    })
        .optional(),
});
