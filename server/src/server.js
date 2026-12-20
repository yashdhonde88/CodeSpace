import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { initSocketServer } from './sockets/socket.server.js';
import { initYjsServer } from './sockets/yjs.server.js';
import { logger } from './utils/logger.js';
async function bootstrap() {
    await connectDatabase();
    const app = createApp();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);
    initYjsServer(httpServer);
    httpServer.listen(env.PORT, () => {
        logger.info(`CodeSpace server listening on port ${env.PORT}`, {
            env: env.NODE_ENV,
            clientUrl: env.CLIENT_URL,
        });
    });
    const shutdown = async (signal) => {
        logger.info(`Received ${signal}, shutting down gracefully...`);
        httpServer.close(async () => {
            await disconnectDatabase();
            process.exit(0);
        });
    };
    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
bootstrap().catch((error) => {
    logger.error('Failed to start server', {
        error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
});
