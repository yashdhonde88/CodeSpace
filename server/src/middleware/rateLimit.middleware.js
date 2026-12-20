import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
export const globalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isTest ? 5000 : 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many API requests, please try again later.',
        },
    },
});
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isTest ? 1000 : 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many authentication attempts, please try again in 15 minutes.',
        },
    },
});
export const executionLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: env.isTest ? 500 : 20,
    keyGenerator: (req) => req.user?._id.toString() || req.ip || 'anonymous',
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: {
            code: 'EXECUTION_RATE_LIMITED',
            message: 'Execution rate limit exceeded (max 20 runs per minute).',
        },
    },
});
