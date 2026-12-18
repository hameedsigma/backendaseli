// controllers/transactionController.js
import * as trxService from '../services/transactionService.js';
import { ok, fail } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount <= 0) {
    return fail(res, 422, 'Nominal harus berupa integer > 0', 'VALIDATION_ERROR');
  }
  const trx = await trxService.create(
    {
      orderId: b.orderId || null,
      customerName: b.customerName,
      amount,
      methodId: b.methodId,
      categoryId: b.categoryId,
      paymentStatus: b.paymentStatus ?? 'Belum dibayar',
      note: b.note,
    },
    req.user.userId
  );
  return ok(res, 201, 'Transaksi dicatat', trx, null);
});

export const list = asyncHandler(async (req, res) => {
  const { search, from, to, status, categoryId } = req.query;
  if (from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) return fail(res, 400, 'Format from tidak valid', 'VALIDATION_ERROR');
  if (to && !/^\d{4}-\d{2}-\d{2}$/.test(to)) return fail(res, 400, 'Format to tidak valid', 'VALIDATION_ERROR');
  const { rows, meta } = await trxService.listWithMeta({
    search, from, to, status, categoryId,
    page: req.query.page, limit: req.query.limit,
  });
  return ok(res, 200, 'Daftar transaksi', rows, meta);
});

export const detail = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Detail transaksi', await trxService.detail(req.params.id), null);
});
