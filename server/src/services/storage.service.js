import { env } from '../config/env.js';
import { getExecutionProvider } from '../modules/execution/judge0.service.js';
export function getStorageStatus() {
    if (env.AWS_S3_BUCKET && env.AWS_REGION) {
        return { provider: 's3', configured: true };
    }
    if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
        return { provider: 'cloudinary', configured: true };
    }
    return { provider: 'mongodb-fallback', configured: false };
}
export function getIntegrationCapabilities() {
    const execProvider = getExecutionProvider();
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
            configured: Boolean(execProvider),
            provider: execProvider,
        },
    };
}
