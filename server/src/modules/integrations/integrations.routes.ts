import { Router } from 'express';
import { getIntegrationCapabilities } from '../../services/storage.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';

const router = Router();

router.get('/status', (_req, res) => {
  sendSuccess(res, getIntegrationCapabilities());
});

export default router;
