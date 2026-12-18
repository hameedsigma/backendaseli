// routes/publicRoutes.js — tanpa auth, rate limited
import { Router } from 'express';
import { publicFormLimiter } from '../middleware/rateLimit.js';
import { getSettings } from '../controllers/publicController.js';
import { postPublicOrder } from '../controllers/orderController.js';

const router = Router();

router.get('/settings', getSettings);
router.post('/orders', publicFormLimiter, postPublicOrder);

export default router;
