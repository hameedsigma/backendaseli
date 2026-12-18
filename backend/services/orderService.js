// services/orderService.js — alur pesanan + transisi status (inti bisnis)
import { withTransaction } from '../config/db.js';
import {
  findById, list as listOrders, insert, update, mapOrder,
  findTransactionsByOrder,
} from '../repositories/orderRepository.js';
import { generateOrderId } from '../utils/idGenerator.js';
import { normalizePhone } from '../utils/phone.js';
import { fillTemplate, getByKey as getTemplate } from './waTemplateService.js';
import { getSetting } from '../repositories/settingsRepository.js';

export class OrderError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

// ---- helpers ----

function buildWaLink(phone, body) {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(body)}`;
}

export function orderVars(order) {
  return {
    nama: order.customer_name,
    id_pesanan: order.order_id,
    detail: order.request_detail,
    porsi: order.portions,
    tanggal: order.scheduled_date,
    waktu: order.scheduled_time,
    total: order.estimate_amount,
    status: order.order_status,
    alasan: order.rejection_reason ?? '',
  };
}

async function assembleDetail(orderId) {
  const row = await findById(orderId);
  if (!row) throw new OrderError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  const detail = mapOrder(row);
  detail.transactions = await findTransactionsByOrder(orderId);
  return detail;
}

// ---- read ----

export async function listOrdersWithMeta({ status, search, page, limit }) {
  page = Math.max(1, Number(page) || 1);
  limit = Math.min(100, Math.max(1, Number(limit) || 10));
  const { rows, total } = await listOrders({ status, search, limit, offset: (page - 1) * limit });
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { rows, meta: { page, limit, total, totalPages } };
}

export async function detail(orderId) {
  return assembleDetail(orderId);
}

// ---- form publik ----

export async function createPublicOrder(input) {
  const orderId = await withTransaction(async (conn) => {
    const id = await generateOrderId(conn);
    await insert(conn, {
      orderId: id,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      requestDetail: input.requestDetail,
      portions: input.portions,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime,
      estimateAmount: 0,
      orderStatus: 'Menunggu evaluasi',
      paymentStatus: 'Belum dibayar',
      channel: 'Form website',
      createdBy: null,
    });
    return id;
  });

  const adminWhatsapp = (await getSetting('admin_whatsapp')) ?? '6281200000000';
  const tpl = await getTemplate('contact');
  const body = tpl
    ? fillTemplate(tpl.message_body, { nama: input.customerName, id_pesanan: orderId })
    : `Halo ${input.customerName}, permintaan Anda ${orderId} telah kami terima.`;

  return {
    orderId,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    status: 'Menunggu evaluasi',
    paymentStatus: 'Belum dibayar',
    waLink: buildWaLink(adminWhatsapp, body),
  };
}

// ---- evaluasi & persetujuan ----

const TERMINAL = new Set(['Ditolak', 'Selesai']);

export async function updateEvaluation(orderId, { kitchenEvaluation, estimateAmount, userId }) {
  const row = await findById(orderId);
  if (!row) throw new OrderError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  if (TERMINAL.has(row.order_status)) {
    throw new OrderError('Pesanan sudah selesai/ditolak dan tidak bisa diubah', 409, 'ORDER_TERMINAL');
  }
  if (estimateAmount !== undefined && (!Number.isFinite(estimateAmount) || estimateAmount < 0)) {
    throw new OrderError('Estimasi tidak boleh negatif', 422, 'ESTIMATE_INVALID');
  }

  await withTransaction(async (conn) => {
    await update(conn, orderId, {
      kitchenEvaluation: kitchenEvaluation !== undefined ? kitchenEvaluation : undefined,
      estimateAmount: estimateAmount !== undefined ? estimateAmount : undefined,
    });
  });
  return assembleDetail(orderId);
}

export async function approve(orderId, { estimateAmount, kitchenEvaluation }) {
  const row = await findById(orderId);
  if (!row) throw new OrderError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  if (row.order_status !== 'Menunggu evaluasi') {
    throw new OrderError('Hanya pesanan berstatus Menunggu evaluasi yang bisa disetujui', 409, 'INVALID_TRANSITION');
  }

  const finalEstimate = estimateAmount !== undefined ? estimateAmount : row.estimate_amount;
  if (!Number.isFinite(finalEstimate) || finalEstimate <= 0) {
    throw new OrderError('Estimasi biaya wajib diisi dan lebih dari 0', 422, 'ESTIMATE_REQUIRED');
  }

  await withTransaction(async (conn) => {
    await update(conn, orderId, {
      estimateAmount: finalEstimate,
      kitchenEvaluation: kitchenEvaluation !== undefined ? kitchenEvaluation : undefined,
      orderStatus: 'Menunggu pembayaran',
    });
  });

  return assembleDetail(orderId);
}

export async function reject(orderId, { rejectionReason }) {
  const row = await findById(orderId);
  if (!row) throw new OrderError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  if (row.order_status !== 'Menunggu evaluasi') {
    throw new OrderError('Hanya pesanan berstatus Menunggu evaluasi yang bisa ditolak', 409, 'INVALID_TRANSITION');
  }
  if (!rejectionReason || !String(rejectionReason).trim()) {
    throw new OrderError('Alasan penolakan wajib diisi', 422, 'REASON_REQUIRED');
  }

  await withTransaction(async (conn) => {
    await update(conn, orderId, {
      rejectionReason: String(rejectionReason).trim(),
      orderStatus: 'Ditolak',
      paymentStatus: 'Tidak ada',
    });
  });
  return assembleDetail(orderId);
}

export async function complete(orderId) {
  const row = await findById(orderId);
  if (!row) throw new OrderError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  if (row.order_status !== 'Diproses dapur') {
    throw new OrderError('Hanya pesanan Diproses dapur yang bisa diselesaikan', 409, 'INVALID_TRANSITION');
  }
  await withTransaction(async (conn) => {
    await update(conn, orderId, { orderStatus: 'Selesai' });
  });
  return assembleDetail(orderId);
}

// ---- WA link ----

export async function buildWaLinkForTemplate(orderId, templateKey) {
  const row = await findById(orderId);
  if (!row) throw new OrderError('Pesanan tidak ditemukan', 404, 'ORDER_NOT_FOUND');
  const tpl = await getTemplate(templateKey);
  if (!tpl) throw new OrderError('Template tidak dikenal', 404, 'TEMPLATE_NOT_FOUND');

  const vars = orderVars(row);
  const body = fillTemplate(tpl.message_body, vars);
  return { waLink: buildWaLink(row.customer_phone, body), messageBody: body };
}
