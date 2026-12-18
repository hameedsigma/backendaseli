// routes/reportRoutes.js — dashboard & laporan
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import {
  getDashboardStats, getDashboardActivity, getReportSummary, exportCsv,
} from '../controllers/reportController.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard/stats', requireRole('Admin', 'Kasir'), getDashboardStats);
router.get('/dashboard/activity', requireRole('Admin'), getDashboardActivity);
router.get('/reports/summary', requireRole('Admin', 'Kasir'), getReportSummary);
router.get('/reports/export', requireRole('Admin'), exportCsv);

export default router;
