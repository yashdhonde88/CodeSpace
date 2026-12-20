export function sendSuccess(res, data, statusCode = 200, message, meta) {
    return res.status(statusCode).json({
        success: true,
        ...(message ? { message } : {}),
        data,
        ...(meta ? { meta } : {}),
    });
}
