import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CLIENT_URL: z.string().default('http://localhost:5173'),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/codespace'),
    JWT_ACCESS_SECRET: z
        .string()
        .min(16)
        .default('codespace_test_access_secret_min_32_chars_long'),
    JWT_REFRESH_SECRET: z
        .string()
        .min(16)
        .default('codespace_test_refresh_secret_min_32_chars_long'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
    COOKIE_SECURE: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    REDIS_URL: z.string().optional().default(''),
    JUDGE0_API_URL: z.string().optional().default(''),
    JUDGE0_API_KEY: z.string().optional().default(''),
    JUDGE0_API_HOST: z.string().optional().default('judge0-ce.p.rapidapi.com'),
    JUDGE0_AUTH_TOKEN: z.string().optional().default(''),
    ONLINECOMPILER_API_KEY: z.string().optional().default(''),
    ONLINECOMPILER_API_URL: z.string().optional().default('https://api.onlinecompiler.io'),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().optional().default('gemini-2.5-flash'),
    OPENAI_API_KEY: z.string().optional().default(''),
    OPENAI_MODEL: z.string().optional().default('gpt-4o-mini'),
    GITHUB_CLIENT_ID: z.string().optional().default(''),
    GITHUB_CLIENT_SECRET: z.string().optional().default(''),
    AWS_S3_BUCKET: z.string().optional().default(''),
    AWS_REGION: z.string().optional().default(''),
    CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
    CLOUDINARY_API_KEY: z.string().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().optional().default(''),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
}
export const env = {
    ...parsed.data,
    isProd: parsed.data.NODE_ENV === 'production',
    isTest: parsed.data.NODE_ENV === 'test',
};
export function getAllowedOrigins() {
    return env.CLIENT_URL.split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);
}
