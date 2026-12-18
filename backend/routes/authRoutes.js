// routes/authRoutes.js
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { postLogin, getMe, postLogout } from '../controllers/authController.js';

const router = Router();

router.post('/login', loginLimiter, postLogin);
router.get('/me', requireAuth, getMe);
router.post('/logout', requireAuth, postLogout);

export default router;
