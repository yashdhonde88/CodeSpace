import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { requireProjectAccess } from '../../middleware/projectAccess.middleware.js';
import { executionLimiter } from '../../middleware/rateLimit.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  getExecutionById,
  getExecutionConfig,
  getProjectExecutionHistory,
  submitExecution,
} from './execution.controller.js';
import {
  executeCodeSchema,
  executionHistoryQuerySchema,
} from './execution.validation.js';

const router = Router();

router.get('/status/config', getExecutionConfig);

router.post(
  '/',
  requireAuth,
  executionLimiter,
  validate({ body: executeCodeSchema }),
  requireProjectAccess('editor', 'body'),
  submitExecution
);

router.get(
  '/history/:projectId',
  optionalAuth,
  requireProjectAccess('viewer', 'projectId'),
  validate({ query: executionHistoryQuerySchema }),
  getProjectExecutionHistory
);

router.get('/:id', optionalAuth, getExecutionById);

export default router;
