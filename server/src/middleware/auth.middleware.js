import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';
function extractBearerToken(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    const token = authHeader.slice(7).trim();
    return token || null;
}
export async function requireAuth(req, _res, next) {
    try {
        const token = extractBearerToken(req);
        if (!token) {
            return next(ApiError.unauthorized('Access token is missing'));
        }
        let decoded;
        try {
            decoded = verifyAccessToken(token);
        }
        catch {
            return next(ApiError.unauthorized('Access token is invalid or expired'));
        }
        const user = await User.findById(decoded.sub);
        if (!user) {
            return next(ApiError.unauthorized('User account no longer exists'));
        }
        req.user = user;
        next();
    }
    catch (error) {
        next(error);
    }
}
export async function optionalAuth(req, _res, next) {
    try {
        const token = extractBearerToken(req);
        if (!token) {
            return next();
        }
        try {
            const decoded = verifyAccessToken(token);
            const user = await User.findById(decoded.sub);
            if (user) {
                req.user = user;
            }
        }
        catch {
            // Ignore invalid token in optionalAuth
        }
        next();
    }
    catch (error) {
        next(error);
    }
}
