import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { authLimiter } from '../../middleware/rateLimit.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { getMe, login, logout, refresh, register, updateMe } from './auth.controller.js';
import { loginSchema, registerSchema, updateProfileSchema } from './auth.validation.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/refresh', authLimiter, refresh);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validate({ body: updateProfileSchema }), updateMe);

export default router;
