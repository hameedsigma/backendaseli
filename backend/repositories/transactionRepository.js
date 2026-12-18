// repositories/transactionRepository.js
import { pool } from '../config/db.js';

const TRX_COLUMNS = `t.transaction_id, t.order_id, t.customer_name, t.transaction_date,
  t.amount, pm.method_name, pm.method_id, tc.category_name, tc.category_id,
  t.payment_status, t.note, t.created_at`;

export function mapTrx(r) {
  return {
    transactionId: r.transaction_id,
    orderId: r.order_id,
    customerName: r.customer_name,
    transactionDate: r.transaction_date,
    amount: r.amount,
    methodId: r.method_id,
    methodName: r.method_name,
    categoryId: r.category_id,
    categoryName: r.category_name,
    paymentStatus: r.payment_status,
    note: r.note,
  };
}

export async function findById(transactionId) {
  const [rows] = await pool.execute(
    `SELECT ${TRX_COLUMNS} FROM transactions t
     JOIN payment_methods pm ON pm.method_id = t.method_id
     JOIN transaction_categories tc ON tc.category_id = t.category_id
     WHERE t.transaction_id = ? LIMIT 1`,
    [transactionId]
  );
  return rows[0] ?? null;
}

export async function findByOrder(orderId) {
  const [rows] = await pool.execute(
    `SELECT ${TRX_COLUMNS} FROM transactions t
     JOIN payment_methods pm ON pm.method_id = t.method_id
     JOIN transaction_categories tc ON tc.category_id = t.category_id
     WHERE t.order_id = ? ORDER BY t.created_at DESC`,
    [orderId]
  );
  return rows;
}

export async function insert(conn, trx) {
  await conn.execute(
    `INSERT INTO transactions
      (transaction_id, order_id, customer_name, transaction_date, amount,
       method_id, category_id, payment_status, note, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [trx.transactionId, trx.orderId ?? null, trx.customerName,
     trx.transactionDate ?? new Date().toISOString().slice(0, 10),
     trx.amount, trx.methodId, trx.categoryId, trx.paymentStatus ?? 'Belum dibayar',
     trx.note ?? null, trx.createdBy ?? null]
  );
}

export async function updateStatusByOrder(conn, orderId, status) {
  await conn.execute(
    'UPDATE transactions SET payment_status = ? WHERE order_id = ?',
    [status, orderId]
  );
}

export async function list({ search, from, to, status, categoryId, limit, offset }) {
  const where = [];
  const params = [];
  if (search) {
    where.push('(t.transaction_id LIKE ? OR t.customer_name LIKE ?)');
    const s = `%${search}%`;
    params.push(s, s);
  }
  if (from) { where.push('t.transaction_date >= ?'); params.push(from); }
  if (to) { where.push('t.transaction_date <= ?'); params.push(to); }
  if (status) { where.push('t.payment_status = ?'); params.push(status); }
  if (categoryId) { where.push('t.category_id = ?'); params.push(categoryId); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await pool.execute(
    `SELECT ${TRX_COLUMNS} FROM transactions t
     JOIN payment_methods pm ON pm.method_id = t.method_id
     JOIN transaction_categories tc ON tc.category_id = t.category_id
     ${whereSql} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
  const [countRows] = await pool.execute(
    `SELECT COUNT(t.transaction_id) AS total FROM transactions t ${whereSql}`,
    params
  );
  return { rows: rows.map(mapTrx), total: countRows[0].total };
}
