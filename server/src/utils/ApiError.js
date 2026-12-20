export class ApiError extends Error {
    statusCode;
    code;
    details;
    constructor(statusCode, message, code = 'API_ERROR', details) {
        super(message);
        this.name = 'ApiError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, ApiError.prototype);
    }
    static badRequest(message, details) {
        return new ApiError(400, message, 'BAD_REQUEST', details);
    }
    static unauthorized(message = 'Authentication required') {
        return new ApiError(401, message, 'UNAUTHORIZED');
    }
    static forbidden(message = 'You do not have permission to perform this action') {
        return new ApiError(403, message, 'FORBIDDEN');
    }
    static notFound(message = 'Resource not found') {
        return new ApiError(404, message, 'NOT_FOUND');
    }
    static conflict(message) {
        return new ApiError(409, message, 'CONFLICT');
    }
    static tooManyRequests(message = 'Too many requests, please try again later') {
        return new ApiError(429, message, 'RATE_LIMITED');
    }
    static serviceUnavailable(message, details) {
        return new ApiError(503, message, 'SERVICE_UNAVAILABLE', details);
    }
}
