import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { executionLimiter } from '../../middleware/rateLimit.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { aiAssistSchema, generateAiAssistance, getAiStatus } from './ai.service.js';

const router = Router();

router.get('/status', (_req, res) => {
  sendSuccess(res, getAiStatus());
});

router.post(
  '/assist',
  requireAuth,
  executionLimiter,
  validate({ body: aiAssistSchema }),
  asyncHandler(async (req, res) => {
    const result = await generateAiAssistance(req.body);
    sendSuccess(res, result);
  })
);

export default router;
