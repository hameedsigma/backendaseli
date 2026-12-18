// controllers/masterDataController.js — payment methods, banks, categories
import {
  listPaymentMethods, findPaymentMethod, insertPaymentMethod, updatePaymentMethod,
  methodInUse, deletePaymentMethod,
  listBankAccounts, findBankAccount, insertBankAccount, updateBankAccount, deleteBankAccount,
  listCategories, findCategory, insertCategory, updateCategory, categoryInUse, deleteCategory,
} from '../repositories/masterDataRepository.js';
import { ok, fail } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

class MasterError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

// ---------- Payment methods ----------
export const listMethods = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Daftar metode pembayaran', await listPaymentMethods(), null);
});

export const createMethod = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const methodName = (b.methodName ?? '').toString().trim();
  if (!methodName) return fail(res, 422, 'Nama metode wajib diisi', 'VALIDATION_ERROR');
  const methodId = await insertPaymentMethod({
    methodName,
    description: b.description ?? null,
    isActive: b.isActive !== false,
  });
  return ok(res, 201, 'Metode pembayaran dibuat', { methodId }, null);
});

export const updateMethod = asyncHandler(async (req, res) => {
  const existing = await findPaymentMethod(req.params.methodId);
  if (!existing) return fail(res, 404, 'Metode pembayaran tidak ditemukan', 'NOT_FOUND');
  const b = req.body ?? {};
  await updatePaymentMethod(req.params.methodId, {
    methodName: b.methodName !== undefined ? String(b.methodName).trim() : undefined,
    description: b.description,
    isActive: b.isActive,
  });
  return ok(res, 200, 'Metode pembayaran diperbarui', await findPaymentMethod(req.params.methodId), null);
});

export const deleteMethod = asyncHandler(async (req, res) => {
  const existing = await findPaymentMethod(req.params.methodId);
  if (!existing) return fail(res, 404, 'Metode pembayaran tidak ditemukan', 'NOT_FOUND');
  if (await methodInUse(req.params.methodId)) {
    return fail(res, 409, 'Metode masih dipakai transaksi', 'IN_USE');
  }
  await deletePaymentMethod(req.params.methodId);
  return ok(res, 200, 'Metode pembayaran dihapus', null, null);
});

// ---------- Bank accounts ----------
export const listBanks = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Daftar rekening bank', await listBankAccounts(), null);
});

export const createBank = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const bankName = (b.bankName ?? '').toString().trim();
  const accountNumber = (b.accountNumber ?? '').toString().trim();
  const accountHolder = (b.accountHolder ?? '').toString().trim();
  if (!bankName || !accountNumber || !accountHolder) {
    return fail(res, 422, 'bankName, accountNumber, dan accountHolder wajib diisi', 'VALIDATION_ERROR');
  }
  const accountId = await insertBankAccount({
    bankName, accountNumber, accountHolder, isActive: b.isActive !== false,
  });
  return ok(res, 201, 'Rekening bank dibuat', { accountId }, null);
});

export const updateBank = asyncHandler(async (req, res) => {
  const existing = await findBankAccount(Number(req.params.accountId));
  if (!existing) return fail(res, 404, 'Rekening tidak ditemukan', 'NOT_FOUND');
  const b = req.body ?? {};
  await updateBankAccount(Number(req.params.accountId), {
    bankName: b.bankName !== undefined ? String(b.bankName).trim() : undefined,
    accountNumber: b.accountNumber !== undefined ? String(b.accountNumber).trim() : undefined,
    accountHolder: b.accountHolder !== undefined ? String(b.accountHolder).trim() : undefined,
    isActive: b.isActive,
  });
  return ok(res, 200, 'Rekening diperbarui', await findBankAccount(Number(req.params.accountId)), null);
});

export const deleteBank = asyncHandler(async (req, res) => {
  const existing = await findBankAccount(Number(req.params.accountId));
  if (!existing) return fail(res, 404, 'Rekening tidak ditemukan', 'NOT_FOUND');
  await deleteBankAccount(Number(req.params.accountId));
  return ok(res, 200, 'Rekening dihapus', null, null);
});

// ---------- Transaction categories ----------
export const listCats = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Daftar kategori transaksi', await listCategories(), null);
});

export const createCat = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const categoryName = (b.categoryName ?? '').toString().trim();
  if (!categoryName) return fail(res, 422, 'Nama kategori wajib diisi', 'VALIDATION_ERROR');
  const categoryId = await insertCategory({ categoryName, description: b.description ?? null });
  return ok(res, 201, 'Kategori dibuat', { categoryId }, null);
});

export const updateCat = asyncHandler(async (req, res) => {
  const existing = await findCategory(req.params.categoryId);
  if (!existing) return fail(res, 404, 'Kategori tidak ditemukan', 'NOT_FOUND');
  const b = req.body ?? {};
  await updateCategory(req.params.categoryId, {
    categoryName: b.categoryName !== undefined ? String(b.categoryName).trim() : undefined,
    description: b.description,
  });
  return ok(res, 200, 'Kategori diperbarui', await findCategory(req.params.categoryId), null);
});

export const deleteCat = asyncHandler(async (req, res) => {
  const existing = await findCategory(req.params.categoryId);
  if (!existing) return fail(res, 404, 'Kategori tidak ditemukan', 'NOT_FOUND');
  if (await categoryInUse(req.params.categoryId)) {
    return fail(res, 409, 'Kategori masih dipakai transaksi', 'IN_USE');
  }
  await deleteCategory(req.params.categoryId);
  return ok(res, 200, 'Kategori dihapus', null, null);
});
