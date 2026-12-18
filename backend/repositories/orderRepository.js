// repositories/orderRepository.js — query orders
import { pool } from '../config/db.js';

const ORDER_COLUMNS = `o.order_id, o.customer_name, o.customer_phone, o.request_detail,
  o.portions, o.scheduled_date, o.scheduled_time, o.estimate_amount,
  o.order_status, o.payment_status, o.channel, o.kitchen_evaluation,
  o.rejection_reason, o.channel`;

export function mapOrder(r) {
  return {
    orderId: r.order_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    requestDetail: r.request_detail,
    portions: r.portions,
    scheduledDate: r.scheduled_date instanceof Date
      ? r.scheduled_date.toISOString().slice(0, 10) : String(r.scheduled_date).slice(0, 10),
    scheduledTime: r.scheduled_time,
    estimateAmount: r.estimate_amount,
    orderStatus: r.order_status,
    paymentStatus: r.payment_status,
    channel: r.channel,
    kitchenEvaluation: r.kitchen_evaluation,
    rejectionReason: r.rejection_reason,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function findById(orderId) {
  const cols = `o.order_id, o.customer_name, o.customer_phone, o.request_detail,
    o.portions, o.scheduled_date, o.scheduled_time, o.estimate_amount,
    o.order_status, o.payment_status, o.channel, o.kitchen_evaluation,
    o.rejection_reason, o.created_at, o.updated_at`;
  const [rows] = await pool.execute(
    `SELECT ${cols} FROM orders o WHERE o.order_id = ? LIMIT 1`,
    [orderId]
  );
  return rows[0] ?? null;
}

export async function list({ status, search, limit, offset }) {
  const where = [];
  const params = [];
  if (status) { where.push('o.order_status = ?'); params.push(status); }
  if (search) {
    where.push('(o.customer_name LIKE ? OR o.order_id LIKE ? OR o.customer_phone LIKE ?)');
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const cols = `o.order_id, o.customer_name, o.customer_phone, o.request_detail,
    o.portions, o.scheduled_date, o.scheduled_time, o.estimate_amount,
    o.order_status, o.payment_status, o.channel, o.kitchen_evaluation,
    o.rejection_reason, o.created_at, o.updated_at`;

  const [rows] = await pool.execute(
    `SELECT ${cols} FROM orders o ${whereSql} ORDER BY o.created_at DESC, o.order_id DESC LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
  const [countRows] = await pool.execute(
    `SELECT COUNT(o.order_id) AS total FROM orders o ${whereSql}`,
    params
  );
  return { rows: rows.map(mapOrder), total: countRows[0].total };
}

export async function insert(conn, order) {
  await conn.execute(
    `INSERT INTO orders
      (order_id, customer_name, customer_phone, request_detail, portions,
       scheduled_date, scheduled_time, estimate_amount, order_status, payment_status,
       channel, kitchen_evaluation, rejection_reason, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
    [order.orderId, order.customerName, order.customerPhone, order.requestDetail,
     order.portions, order.scheduledDate, order.scheduledTime, order.estimateAmount ?? 0,
     order.orderStatus ?? 'Menunggu evaluasi', order.paymentStatus ?? 'Belum dibayar',
     order.channel ?? 'Form website', order.createdBy ?? null]
  );
}

export async function update(conn, orderId, fields) {
  const sets = [];
  const params = [];
  const map = {
    kitchenEvaluation: 'kitchen_evaluation',
    estimateAmount: 'estimate_amount',
    orderStatus: 'order_status',
    paymentStatus: 'payment_status',
    rejectionReason: 'rejection_reason',
  };
  for (const [k, col] of Object.entries(map)) {
    if (fields[k] !== undefined) { sets.push(`${col} = ?`); params.push(fields[k]); }
  }
  if (sets.length === 0) return;
  params.push(orderId);
  await conn.execute(`UPDATE orders SET ${sets.join(', ')} WHERE order_id = ?`, params);
}

/** Transaksi terkait order (untuk detail). */
export async function findTransactionsByOrder(orderId) {
  const [rows] = await pool.execute(
    `SELECT t.transaction_id, t.amount, pm.method_name, tc.category_name,
            t.payment_status, t.transaction_date
     FROM transactions t
     JOIN payment_methods pm ON pm.method_id = t.method_id
     JOIN transaction_categories tc ON tc.category_id = t.category_id
     WHERE t.order_id = ? ORDER BY t.created_at DESC`,
    [orderId]
  );
  return rows.map((r) => ({
    transactionId: r.transaction_id,
    amount: r.amount,
    methodName: r.method_name,
    categoryName: r.category_name,
    paymentStatus: r.payment_status,
    transactionDate: r.transaction_date,
  }));
}
