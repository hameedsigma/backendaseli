// controllers/reportController.js — dashboard & reports
import { mapOrder } from '../repositories/orderRepository.js';
import { dashboardStats, recentOrders, reportSummary, exportRows } from '../repositories/reportRepository.js';
import { ok } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Statistik dashboard', await dashboardStats(), null);
});

export const getDashboardActivity = asyncHandler(async (req, res) => {
  const rows = await recentOrders(5);
  return ok(res, 200, 'Aktivitas terbaru', rows.map(mapOrder), null);
});

export const getReportSummary = asyncHandler(async (req, res) => {
  const period = ['harian', 'mingguan', 'bulanan'].includes(req.query.period)
    ? req.query.period : 'bulanan';
  const categoryId = req.query.categoryId || req.query.category || null;
  const data = await reportSummary(period, categoryId);
  return ok(res, 200, 'Rekapitulasi laporan', data, null);
});

export const exportCsv = asyncHandler(async (req, res) => {
  const period = ['harian', 'mingguan', 'bulanan'].includes(req.query.period)
    ? req.query.period : 'bulanan';
  const rows = await exportRows(period);

  const header = 'transaction_id,order_id,customer_name,transaction_date,amount,method_name,category_name,payment_status';
  const lines = rows.map((r) => [
    r.transaction_id, r.order_id ?? '-', r.customer_name, r.transaction_date,
    r.amount, r.method_name, r.category_name, r.payment_status,
  ].map((v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(','));

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="laporan-${period}.csv"`);
  return res.status(200).send([header, ...lines].join('\n'));
});
