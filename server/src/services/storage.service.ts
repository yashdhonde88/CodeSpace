import { env } from '../config/env.js';

export interface StorageStatus {
  provider: 's3' | 'cloudinary' | 'mongodb-fallback';
  configured: boolean;
}

export function getStorageStatus(): StorageStatus {
  if (env.AWS_S3_BUCKET && env.AWS_REGION) {
    return { provider: 's3', configured: true };
  }
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    return { provider: 'cloudinary', configured: true };
  }
  return { provider: 'mongodb-fallback', configured: false };
}

export function getIntegrationCapabilities() {
  return {
    storage: getStorageStatus(),
    redis: {
      configured: Boolean(env.REDIS_URL),
      mode: env.REDIS_URL ? 'redis+bullmq' : 'in-memory-fallback',
    },
    githubOAuth: {
      configured: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    },
    judge0: {
      configured: Boolean(env.JUDGE0_API_URL),
    },
  };
}
