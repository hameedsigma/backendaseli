// services/transactionService.js — transaksi POS + verifikasi pembayaran (satu kode path)
import { withTransaction } from '../config/db.js';
import * as trxRepo from '../repositories/transactionRepository.js';
import { mapTrx } from '../repositories/transactionRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import { generateTrxId } from '../utils/idGenerator.js';
import { findPaymentMethod, findMethodByName, findCategory } from '../repositories/masterDataRepository.js';
import { findById as findOrderById, update as updateOrder } from '../repositories/orderRepository.js';

export class TrxError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

/**
 * SATU kode path sinkronisasi (FR-05.2 == FR-06.3):
 * order Menunggu pembayaran -> Lunas + Diproses dapur, upsert transaksi Lunas.
 * Harus dipanggil di dalam transaksi SQL (conn).
 */
export async function markOrderPaid(conn, { orderId, estimateAmount, methodId, note, userId }) {
  // 1. order -> Lunas + Diproses dapur
  await updateOrder(conn, orderId, {
    paymentStatus: 'Lunas',
    orderStatus: 'Diproses dapur',
  });

  // 2. upsert transaksi Lunas bila belum ada untuk order ini
  const existing = await trxRepo.findByOrder(orderId);
  const lunas = existing.find((t) => t.paymentStatus === 'Lunas');
  if (lunas) return lunas.transactionId;

  const transactionId = await generateTrxId(conn);
  const order = await findOrderById(orderId);
  await trxRepo.insert(conn, {
    transactionId,
    orderId,
    customerName: order.customer_name,
    amount: estimateAmount ?? order.estimate_amount,
    methodId,
    categoryId: 'CAT-001', // Pembayaran pesanan
    paymentStatus: 'Lunas',
    note: note ?? null,
    createdBy: userId ?? null,
  });
  return transactionId;
}

/** POST /orders/:id/verify-payment (Admin). */
export async function verifyPayment(orderId, { methodName, transactionNote, userId }) {
  const order = await findOrderById(orderId);
  if (!order) throw new TrxError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  if (order.order_status !== 'Menunggu pembayaran') {
    throw new TrxError('Hanya pesanan Menunggu pembayaran yang bisa diverifikasi', 409, 'INVALID_TRANSITION');
  }

  let method = null;
  if (methodName) method = await findMethodByName(methodName);
  if (!method) method = await findPaymentMethod('PM-001'); // default Transfer bank
  if (!method) throw new TrxError('Metode pembayaran tidak tersedia', 422, 'METHOD_INVALID');

  const transactionId = await withTransaction(async (conn) =>
    markOrderPaid(conn, {
      orderId,
      estimateAmount: order.estimate_amount,
      methodId: method.method_id,
      note: transactionNote,
      userId,
    })
  );

  return {
    order: await orderRepo.findById(orderId).then((r) => orderRepo.mapOrder(r)),
    transactionId,
  };
}

/** POST /transactions (Admin/Kasir). */
export async function create(input, userId) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new TrxError('Nominal transaksi harus lebih dari 0', 422, 'AMOUNT_INVALID');
  }
  const method = await findPaymentMethod(input.methodId);
  if (!method) throw new TrxError('Metode pembayaran tidak dikenal', 422, 'METHOD_INVALID');
  const category = await findCategory(input.categoryId);
  if (!category) throw new TrxError('Kategori transaksi tidak dikenal', 422, 'CATEGORY_INVALID');

  let order = null;
  if (input.orderId) {
    order = await findOrderById(input.orderId);
    if (!order) throw new TrxError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
    if (!['Menunggu pembayaran', 'Diproses dapur'].includes(order.order_status)) {
      throw new TrxError('Pesanan belum disetujui untuk pembayaran', 409, 'ORDER_NOT_APPROVED');
    }
  }

  let result;
  await withTransaction(async (conn) => {
    const transactionId = await generateTrxId(conn);
    await trxRepo.insert(conn, {
      transactionId,
      orderId: input.orderId ?? null,
      customerName: input.customerName ?? order?.customer_name ?? 'Umum',
      amount: input.amount,
      methodId: input.methodId,
      categoryId: input.categoryId,
      paymentStatus: input.paymentStatus ?? 'Belum dibayar',
      note: input.note,
      createdBy: userId,
    });

    // FR-06.3: transaksi Lunas pada order Menunggu pembayaran -> order maju
    if (order && order.order_status === 'Menunggu pembayaran' && input.paymentStatus === 'Lunas') {
      await markOrderPaid(conn, {
        orderId: order.order_id,
        estimateAmount: input.amount >= order.estimate_amount ? input.amount : order.estimate_amount,
        methodId: input.methodId,
        note: input.note,
        userId,
      });
    }
    result = transactionId;
  });

  return mapTrx(await trxRepo.findById(result));
}

export async function listWithMeta({ search, from, to, status, categoryId, page, limit }) {
  page = Math.max(1, Number(page) || 1);
  limit = Math.min(100, Math.max(1, Number(limit) || 10));
  const { rows, total } = await trxRepo.list({
    search, from, to, status, categoryId, limit, offset: (page - 1) * limit,
  });
  return { rows, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

export async function detail(transactionId) {
  const trx = await trxRepo.findById(transactionId);
  if (!trx) throw new TrxError('Transaksi tidak ditemukan', 404, 'TRX_NOT_FOUND');
  let order = null;
  if (trx.order_id) {
    const row = await orderRepo.findById(trx.order_id);
    if (row) {
      order = {
        orderId: row.order_id,
        customerName: row.customer_name,
        orderStatus: row.order_status,
        paymentStatus: row.payment_status,
        estimateAmount: row.estimate_amount,
        scheduledDate: row.scheduled_date,
      };
    }
  }
  return { ...trxRepo.mapTrx(trx), order };
}
