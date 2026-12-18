// routes/masterDataRoutes.js — payment-methods, bank-accounts, transaction-categories
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import {
  listMethods, createMethod, updateMethod, deleteMethod,
  listBanks, createBank, updateBank, deleteBank,
  listCats, createCat, updateCat, deleteCat,
} from '../controllers/masterDataController.js';

const router = Router();

// GET terbuka untuk semua role login (spec §10: "kecuali GET")
const pm = Router();
pm.get('/', requireAuth, listMethods);
pm.post('/', requireAuth, requireRole('Admin'), createMethod);
pm.put('/:methodId', requireAuth, requireRole('Admin'), updateMethod);
pm.delete('/:methodId', requireAuth, requireRole('Admin'), deleteMethod);

const ba = Router();
ba.get('/', requireAuth, listBanks);
ba.post('/', requireAuth, requireRole('Admin'), createBank);
ba.put('/:accountId', requireAuth, requireRole('Admin'), updateBank);
ba.delete('/:accountId', requireAuth, requireRole('Admin'), deleteBank);

const tc = Router();
tc.get('/', requireAuth, listCats);
tc.post('/', requireAuth, requireRole('Admin'), createCat);
tc.put('/:categoryId', requireAuth, requireRole('Admin'), updateCat);
tc.delete('/:categoryId', requireAuth, requireRole('Admin'), deleteCat);

router.use('/payment-methods', pm);
router.use('/bank-accounts', ba);
router.use('/transaction-categories', tc);

export default router;
