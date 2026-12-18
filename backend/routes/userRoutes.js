// routes/userRoutes.js — Admin only
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { list, detail, create, update, remove } from '../controllers/userController.js';

const router = Router();
router.use(requireAuth, requireRole('Admin'));

router.get('/', list);
router.post('/', create);
router.get('/:userId', detail);
router.put('/:userId', update);
router.delete('/:userId', remove);

export default router;
