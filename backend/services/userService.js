// services/userService.js — CRUD staf (Admin)
import bcrypt from 'bcryptjs';
import {
  findAll, findById, insertUser, emailExists, updateUser,
  updatePasswordHash, findRoleIdByName, hasRelations,
  deactivateUser, hardDeleteUser, nextUserId, findAllWithHash,
} from '../repositories/userRepository.js';

export class UserError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const VALID_ROLES = ['Admin', 'Kasir', 'Staf Operasional'];

function toPublic(row) {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role_name,
    accountStatus: row.account_status,
    joinedDate: row.joined_date instanceof Date
      ? row.joined_date.toISOString().slice(0, 10)
      : row.joined_date,
  };
}

export async function listUsers() {
  const rows = await findAll();
  return rows.map(toPublic);
}

export async function getUser(userId) {
  const row = await findById(userId);
  if (!row) throw new UserError('Pengguna tidak ditemukan', 404, 'USER_NOT_FOUND');
  return toPublic(row);
}

export async function createUser({ fullName, email, phone, password, role }) {
  if (!VALID_ROLES.includes(role)) {
    throw new UserError('Peran tidak dikenal', 422, 'ROLE_INVALID');
  }
  if (await emailExists(email)) {
    throw new UserError('Email sudah dipakai pengguna lain', 409, 'EMAIL_DUPLICATE');
  }
  const roleId = await findRoleIdByName(role);
  const userId = await nextUserId();
  const passwordHash = await bcrypt.hash(password, 10);
  await insertUser({
    userId, fullName, email, phone, passwordHash, roleId, accountStatus: 'Aktif',
  });
  return getUser(userId);
}

export async function updateUserById(userId, { fullName, phone, role, accountStatus }) {
  const existing = await findById(userId);
  if (!existing) throw new UserError('Pengguna tidak ditemukan', 404, 'USER_NOT_FOUND');

  if (accountStatus !== undefined && !['Aktif', 'Nonaktif'].includes(accountStatus)) {
    throw new UserError('Status akun tidak valid', 422, 'STATUS_INVALID');
  }

  let roleId = null;
  if (role !== undefined) {
    if (!VALID_ROLES.includes(role)) {
      throw new UserError('Peran tidak dikenal', 422, 'ROLE_INVALID');
    }
    roleId = await findRoleIdByName(role);
  }

  await updateUser(userId, { fullName, phone, accountStatus }, roleId);
  return getUser(userId);
}

export async function deleteUser(userId) {
  const existing = await findById(userId);
  if (!existing) throw new UserError('Pengguna tidak ditemukan', 404, 'USER_NOT_FOUND');

  if (await hasRelations(userId)) {
    await deactivateUser(userId); // soft delete
    return { deleted: false, mode: 'soft' };
  }
  await hardDeleteUser(userId);
  return { deleted: true, mode: 'hard' };
}

/** Ganti hash dummy seed user demo -> bcrypt nyata. */
export async function rehashDemoPasswords(plainPassword = 'password123') {
  const users = await findAllWithHash();
  const hash = await bcrypt.hash(plainPassword, 10);
  let n = 0;
  for (const u of users) {
    if (/dummyhash/i.test(u.password_hash ?? '') || !/^\$2[aby]\$/.test(u.password_hash ?? '')) {
      await updatePasswordHash(u.user_id, hash);
      n += 1;
    }
  }
  return n;
}
