// repositories/reportRepository.js — agregasi dashboard & laporan
import { pool } from '../config/db.js';

export async function dashboardStats() {
  const [rows] = await pool.execute(
    `SELECT
       (SELECT COUNT(*) FROM orders) AS total_orders,
       (SELECT COUNT(*) FROM orders WHERE order_status IN ('Menunggu evaluasi','Menunggu pembayaran')) AS waiting_action,
       (SELECT COUNT(*) FROM orders WHERE order_status = 'Diproses dapur') AS in_progress,
       (SELECT COUNT(*) FROM orders WHERE order_status = 'Selesai') AS completed,
       (SELECT COUNT(*) FROM orders WHERE order_status = 'Ditolak') AS rejected,
       (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE payment_status = 'Lunas') AS revenue_lunas`,
    []
  );
  const r = rows[0];
  return {
    totalOrders: r.total_orders,
    waitingAction: r.waiting_action,
    inProgress: r.in_progress,
    completed: r.completed,
    rejected: r.rejected,
    revenueLunas: r.revenue_lunas,
  };
}

export async function recentOrders(limit = 5) {
  const [rows] = await pool.execute(
    `SELECT order_id, customer_name, customer_phone, request_detail, portions,
            scheduled_date, scheduled_time, estimate_amount, order_status,
            payment_status, channel, kitchen_evaluation, rejection_reason,
            created_at, updated_at
     FROM orders ORDER BY created_at DESC, order_id DESC LIMIT ?`,
    [String(limit)]
  );
  return rows;
}

export function periodRange(period) {
  const today = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  if (period === 'harian') return { from: iso(today), to: iso(today) };
  if (period === 'mingguan') {
    const week = new Date(today.getTime() - 6 * 86400000);
    return { from: iso(week), to: iso(today) };
  }
  // bulanan: jendela 30 hari terakhir (mencakup data seed demo)
  const month = new Date(today.getTime() - 29 * 86400000);
  return { from: iso(month), to: iso(today) };
}

export async function reportSummary(period, categoryId) {
  const { from, to } = periodRange(period);
  const params = [from, to];
  let categoryFilter = '';
  if (categoryId) { categoryFilter = ' AND t.category_id = ?'; params.push(categoryId); }

  const [rows] = await pool.execute(
    `SELECT
       COUNT(t.transaction_id) AS count_transactions,
       SUM(CASE WHEN t.payment_status = 'Lunas' THEN 1 ELSE 0 END) AS count_lunas,
       SUM(CASE WHEN t.payment_status = 'Lunas' THEN t.amount ELSE 0 END) AS total_lunas,
       SUM(t.amount) AS total_all
     FROM transactions t
     WHERE t.transaction_date BETWEEN ? AND ?${categoryFilter}`,
    params
  );
  const s = rows[0];

  const byCategoryParams = [from, to];
  let byCatFilter = '';
  if (categoryId) { byCatFilter = ' AND t.category_id = ?'; byCategoryParams.push(categoryId); }
  const [byCat] = await pool.execute(
    `SELECT tc.category_name, COUNT(*) AS count, SUM(t.amount) AS sum
     FROM transactions t JOIN transaction_categories tc ON tc.category_id = t.category_id
     WHERE t.transaction_date BETWEEN ? AND ?${byCatFilter}
     GROUP BY tc.category_name ORDER BY sum DESC`,
    byCategoryParams
  );

  const [byMethod] = await pool.execute(
    `SELECT pm.method_name, SUM(t.amount) AS sum
     FROM transactions t JOIN payment_methods pm ON pm.method_id = t.method_id
     WHERE t.transaction_date BETWEEN ? AND ? AND t.payment_status = 'Lunas'
     GROUP BY pm.method_name ORDER BY sum DESC`,
    [from, to]
  );

  const countLunas = Number(s.count_lunas ?? 0);
  const totalLunas = Number(s.total_lunas ?? 0);
  return {
    period,
    categoryFilter: categoryId ?? null,
    fromDate: from,
    toDate: to,
    countTransactions: s.count_transactions,
    countLunas,
    totalLunas,
    totalAll: s.total_all ?? 0,
    averageLunas: countLunas > 0 ? Math.round(totalLunas / countLunas) : 0,
    byCategory: byCat.map((r) => ({ categoryName: r.category_name, count: r.count, sum: r.sum })),
    byMethod: byMethod.map((r) => ({ methodName: r.method_name, sum: r.sum })),
  };
}

export async function exportRows(period) {
  const { from, to } = periodRange(period);
  const [rows] = await pool.execute(
    `SELECT t.transaction_id, t.order_id, t.customer_name, t.transaction_date,
            t.amount, pm.method_name, tc.category_name, t.payment_status
     FROM transactions t
     JOIN payment_methods pm ON pm.method_id = t.method_id
     JOIN transaction_categories tc ON tc.category_id = t.category_id
     WHERE t.transaction_date BETWEEN ? AND ?
     ORDER BY t.transaction_date DESC, t.transaction_id DESC`,
    [from, to]
  );
  return rows;
}
