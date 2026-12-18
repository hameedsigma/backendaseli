// controllers/userController.js
import {
  listUsers, getUser, createUser, updateUserById, deleteUser,
} from '../services/userService.js';
import { ok, fail } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const list = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Daftar pengguna', await listUsers(), null);
});

export const detail = asyncHandler(async (req, res) => {
  const user = await getUser(req.params.userId);
  return ok(res, 200, 'Detail pengguna', user, null);
});

export const create = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const fullName = (b.fullName ?? '').toString().trim();
  const email = (b.email ?? '').toString().trim().toLowerCase();
  const phone = (b.phone ?? '').toString().trim();
  const password = (b.password ?? '').toString();
  const role = b.role;

  if (!fullName) return fail(res, 422, 'Nama lengkap wajib diisi', 'VALIDATION_ERROR');
  if (!EMAIL_RE.test(email)) return fail(res, 422, 'Format email tidak valid', 'VALIDATION_ERROR');
  if (!role) return fail(res, 422, 'Peran wajib dipilih', 'VALIDATION_ERROR');
  if (password.length < 8) return fail(res, 422, 'Password minimal 8 karakter', 'VALIDATION_ERROR');

  const user = await createUser({ fullName, email, phone, password, role });
  return ok(res, 201, 'Pengguna berhasil dibuat', user, null);
});

export const update = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const fields = {};
  if (b.fullName !== undefined) fields.fullName = String(b.fullName).trim();
  if (b.phone !== undefined) fields.phone = String(b.phone).trim();
  if (b.role !== undefined) fields.role = b.role;
  if (b.accountStatus !== undefined) fields.accountStatus = b.accountStatus;

  const user = await updateUserById(req.params.userId, fields);
  return ok(res, 200, 'Pengguna berhasil diperbarui', user, null);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteUser(req.params.userId);
  const message = result.mode === 'soft'
    ? 'Pengguna dinonaktifkan karena masih memiliki data terkait'
    : 'Pengguna berhasil dihapus';
  return ok(res, 200, message, result, null);
});
