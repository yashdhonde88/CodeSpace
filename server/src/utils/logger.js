import { env } from '../config/env.js';
function formatLog(level, message, meta) {
    const payload = {
        timestamp: new Date().toISOString(),
        level,
        message,
        ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
    };
    return JSON.stringify(payload);
}
export const logger = {
    info(message, meta) {
        if (!env.isTest) {
            console.log(formatLog('info', message, meta));
        }
    },
    warn(message, meta) {
        if (!env.isTest) {
            console.warn(formatLog('warn', message, meta));
        }
    },
    error(message, meta) {
        console.error(formatLog('error', message, meta));
    },
    debug(message, meta) {
        if (env.NODE_ENV === 'development') {
            console.debug(formatLog('debug', message, meta));
        }
    },
};
