// routes/orderRoutes.js — workspace admin (RBAC per spec §3)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import {
  list, detail, updateEvaluation, approve, reject, complete,
  waLink, verifyPayment,
} from '../controllers/orderController.js';

const router = Router();
router.use(requireAuth);

// GET: Admin/Kasir/Staf
router.get('/', requireRole('Admin', 'Kasir', 'Staf Operasional'), list);
router.get('/:id', requireRole('Admin', 'Kasir', 'Staf Operasional'), detail);

// PUT evaluasi: Admin + Staf
router.put('/:id', requireRole('Admin', 'Staf Operasional'), updateEvaluation);

// Approve/reject/complete/verify: Admin only
router.post('/:id/approve', requireRole('Admin'), approve);
router.post('/:id/reject', requireRole('Admin'), reject);
router.post('/:id/complete', requireRole('Admin'), complete);
router.post('/:id/verify-payment', requireRole('Admin'), verifyPayment);

// WA link: Admin/Kasir
router.get('/:id/wa-link', requireRole('Admin', 'Kasir'), waLink);

export default router;
