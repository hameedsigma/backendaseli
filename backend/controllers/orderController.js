// controllers/orderController.js
import * as orderService from '../services/orderService.js';
import { ok, fail } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

const STATUS_ENUM = ['Menunggu evaluasi', 'Menunggu pembayaran', 'Diproses dapur', 'Selesai', 'Ditolak'];

export const list = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  if (status && !STATUS_ENUM.includes(status)) {
    return fail(res, 400, 'Status pesanan tidak valid', 'VALIDATION_ERROR');
  }
  const { rows, meta } = await orderService.listOrdersWithMeta({
    status, search, page: req.query.page, limit: req.query.limit,
  });
  return ok(res, 200, 'Daftar pesanan', rows, meta);
});

export const detail = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Detail pesanan', await orderService.detail(req.params.id), null);
});

export const updateEvaluation = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const fields = {};
  if (b.kitchenEvaluation !== undefined) fields.kitchenEvaluation = String(b.kitchenEvaluation);
  if (b.estimateAmount !== undefined) {
    const n = Number(b.estimateAmount);
    if (!Number.isInteger(n) || n < 0) {
      return fail(res, 422, 'Estimasi harus berupa angka >= 0', 'VALIDATION_ERROR');
    }
    fields.estimateAmount = n;
  }
  const order = await orderService.updateEvaluation(req.params.id, { ...fields, userId: req.user.userId });
  return ok(res, 200, 'Pesanan diperbarui', order, null);
});

export const approve = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const order = await orderService.approve(req.params.id, {
    estimateAmount: b.estimateAmount !== undefined ? Number(b.estimateAmount) : undefined,
    kitchenEvaluation: b.kitchenEvaluation,
  });
  return ok(res, 200, 'Pesanan disetujui, instruksi pembayaran siap dikirim', { order }, null);
});

export const reject = asyncHandler(async (req, res) => {
  const order = await orderService.reject(req.params.id, { rejectionReason: req.body?.rejectionReason });
  return ok(res, 200, 'Pesanan ditolak', order, null);
});

export const complete = asyncHandler(async (req, res) => {
  const order = await orderService.complete(req.params.id);
  return ok(res, 200, 'Pesanan selesai', order, null);
});

export const waLink = asyncHandler(async (req, res) => {
  const templateKey = req.query.template;
  if (!templateKey) return fail(res, 400, 'Parameter template wajib diisi', 'VALIDATION_ERROR');
  const data = await orderService.buildWaLinkForTemplate(req.params.id, templateKey);
  return ok(res, 200, 'Link WhatsApp siap', data, null);
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { verifyPayment } = await import('../services/transactionService.js');
  const result = await verifyPayment(req.params.id, {
    methodName: req.body?.methodName,
    transactionNote: req.body?.transactionNote,
    userId: req.user.userId,
  });
  return ok(res, 200, 'Pembayaran terverifikasi, pesanan diproses dapur', { order: result.order }, null);
});

// ---- form publik (dipasang di publicRoutes) ----
export const postPublicOrder = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const customerName = (b.customerName ?? '').toString().trim();
  const customerPhone = (b.customerPhone ?? '').toString().trim();
  const requestDetail = (b.requestDetail ?? '').toString().trim();
  const portions = Number(b.portions);
  const scheduledDate = (b.scheduledDate ?? '').toString();
  const scheduledTime = (b.scheduledTime ?? '').toString();

  if (!customerName) return fail(res, 422, 'Nama pelanggan wajib diisi', 'VALIDATION_ERROR');
  if (!customerPhone) return fail(res, 422, 'Nomor telepon wajib diisi', 'VALIDATION_ERROR');
  if (!requestDetail) return fail(res, 422, 'Detail permintaan wajib diisi', 'VALIDATION_ERROR');
  if (!Number.isInteger(portions) || portions < 1) return fail(res, 422, 'Porsi minimal 1', 'VALIDATION_ERROR');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) return fail(res, 422, 'Format tanggal harus YYYY-MM-DD', 'VALIDATION_ERROR');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime)) return fail(res, 422, 'Format waktu harus HH:MM', 'VALIDATION_ERROR');

  const data = await orderService.createPublicOrder({
    customerName, customerPhone, requestDetail, portions,
    scheduledDate, scheduledTime: `${scheduledTime}:00`,
  });
  return ok(res, 201, 'Permintaan berhasil dikirim', data, null);
});
