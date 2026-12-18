// routes/waTemplateRoutes.js
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { list, updateOne, resetOne } from '../controllers/waTemplateController.js';

const router = Router();

// GET: Admin & Kasir; PUT/POST reset: Admin only (spec §3 matrix)
router.get('/wa-templates', requireAuth, list);
router.put('/wa-templates/:templateKey', requireAuth, requireRole('Admin'), updateOne);
router.post('/wa-templates/:templateKey/reset', requireAuth, requireRole('Admin'), resetOne);

export default router;
