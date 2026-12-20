import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
export function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}
export function generateOpaqueToken(bytes = 48) {
    return crypto.randomBytes(bytes).toString('hex');
}
export function signAccessToken(user) {
    const payload = {
        sub: user._id.toString(),
        email: user.email,
        name: user.name,
        type: 'access',
    };
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });
}
export function verifyAccessToken(token) {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (!decoded || decoded.type !== 'access' || !decoded.sub) {
        throw new Error('Invalid access token');
    }
    return decoded;
}
export function computeContentHash(content) {
    return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}
