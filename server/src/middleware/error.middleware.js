import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';
export function notFoundHandler(req, _res, next) {
    next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}
export function errorHandler(err, req, res, _next) {
    if (err instanceof ApiError) {
        res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                ...(err.details ? { details: err.details } : {}),
            },
        });
        return;
    }
    if (err instanceof ZodError) {
        res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid request data',
                details: err.flatten().fieldErrors,
            },
        });
        return;
    }
    // Handle MongoDB duplicate key error
    if (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 11000) {
        res.status(409).json({
            success: false,
            error: {
                code: 'DUPLICATE_KEY',
                message: 'A resource with that unique identifier already exists',
            },
        });
        return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error';
    logger.error('Unhandled request error', {
        method: req.method,
        url: req.originalUrl,
        message,
        stack: err instanceof Error ? err.stack : undefined,
    });
    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_ERROR',
            message: env.isProd ? 'Internal server error' : message,
        },
    });
}
