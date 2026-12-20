import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let redisClient: Redis | null = null;
const memoryCache = new Map<string, { value: string; expiresAt: number }>();

export function getRedisClient(): Redis | null {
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

export async function cacheSet(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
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

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedisClient();

  if (client && client.status === 'ready') {
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return JSON.parse(entry.value) as T;
}

export async function cacheDel(key: string): Promise<void> {
  const client = getRedisClient();
  if (client && client.status === 'ready') {
    await client.del(key);
  }
  memoryCache.delete(key);
}
