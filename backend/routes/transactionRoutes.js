// routes/transactionRoutes.js — Admin & Kasir
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { create, list, detail } from '../controllers/transactionController.js';

const router = Router();
router.use(requireAuth, requireRole('Admin', 'Kasir'));

router.get('/', list);
router.post('/', create);
router.get('/:id', detail);

export default router;
