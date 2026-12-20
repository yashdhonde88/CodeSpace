import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
let redisClient = null;
const memoryCache = new Map();
export function getRedisClient() {
    if (!env.REDIS_URL || env.isTest) {
        return null;
    }
    if (!redisClient) {
        redisClient = new Redis(env.REDIS_URL, {
            maxRetriesPerRequest: null,
            lazyConnect: true,
        });
        redisClient.on('error', (err) => {
            logger.warn('Redis connection error (using graceful fallback)', {
                message: err.message,
            });
        });
    }
    return redisClient;
}
export async function cacheSet(key, value, ttlSeconds = 60) {
    const serialized = JSON.stringify(value);
    const client = getRedisClient();
    if (client && client.status === 'ready') {
        await client.set(key, serialized, 'EX', ttlSeconds);
        return;
    }
    memoryCache.set(key, {
        value: serialized,
        expiresAt: Date.now() + ttlSeconds * 1000,
    });
}
export async function cacheGet(key) {
    const client = getRedisClient();
    if (client && client.status === 'ready') {
        const raw = await client.get(key);
        return raw ? JSON.parse(raw) : null;
    }
    const entry = memoryCache.get(key);
    if (!entry)
        return null;
    if (Date.now() > entry.expiresAt) {
        memoryCache.delete(key);
        return null;
    }
    return JSON.parse(entry.value);
}
export async function cacheDel(key) {
    const client = getRedisClient();
    if (client && client.status === 'ready') {
        await client.del(key);
    }
    memoryCache.delete(key);
}
