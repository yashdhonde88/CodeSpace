import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { globalApiLimiter } from './middleware/rateLimit.middleware.js';
import aiRoutes from './modules/ai/ai.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import { invitationsRouter, projectCollaborationRouter, } from './modules/collaboration/collaboration.routes.js';
import executionRoutes from './modules/execution/execution.routes.js';
import { filesRouter, projectFilesRouter } from './modules/files/files.routes.js';
import integrationsRoutes from './modules/integrations/integrations.routes.js';
import projectsRoutes from './modules/projects/projects.routes.js';
import templatesRoutes from './modules/templates/templates.routes.js';
export function createApp() {
    const app = express();
    app.set('trust proxy', 1);
    app.use(helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false,
    }));
    const allowedOrigins = env.CLIENT_URL.split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);
    app.use(cors({
        origin: (origin, callback) => {
            const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
            if (!origin || allowedOrigins.includes(normalizedOrigin) || !env.isProd) {
                callback(null, true);
                return;
            }
            callback(new Error(`Origin ${origin} not allowed by CORS`));
        },
        credentials: true,
    }));
    app.use(express.json({ limit: '2mb' }));
    app.use(express.urlencoded({ extended: true, limit: '2mb' }));
    app.use(cookieParser());
    if (!env.isTest) {
        app.use(morgan(env.isProd ? 'combined' : 'dev'));
    }
    app.get('/health', (_req, res) => {
        res.json({ success: true, data: { status: 'ok', service: 'codespace-api' } });
    });
    app.use('/api/v1', globalApiLimiter);
    app.get('/api/v1/health', (_req, res) => {
        res.json({
            success: true,
            data: {
                status: 'ok',
                service: 'codespace-api',
                timestamp: new Date().toISOString(),
            },
        });
    });
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/templates', templatesRoutes);
    app.use('/api/v1/projects', projectsRoutes);
    app.use('/api/v1/projects/:id/files', projectFilesRouter);
    app.use('/api/v1/projects/:id', projectCollaborationRouter);
    app.use('/api/v1/invitations', invitationsRouter);
    app.use('/api/v1/files', filesRouter);
    app.use('/api/v1/execute', executionRoutes);
    app.use('/api/v1/ai', aiRoutes);
    app.use('/api/v1/integrations', integrationsRoutes);
    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
}
