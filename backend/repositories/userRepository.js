// repositories/userRepository.js — SATU-SATUNYA tempat query users
import { pool } from '../config/db.js';

const BASE_COLUMNS = `u.user_id, u.full_name, u.email, u.phone, u.role_id,
  u.account_status, u.joined_date, r.role_name`;

const AUTH_COLUMNS = `u.user_id, u.full_name, u.email, u.password_hash,
  u.account_status, u.role_id, r.role_name`;

/** Cari user + hash untuk verifikasi login. */
export async function findAuthByEmail(email) {
  const sql = `SELECT ${AUTH_COLUMNS} FROM users u
    JOIN roles r ON r.role_id = u.role_id
    WHERE u.email = ? LIMIT 1`;
  const [rows] = await pool.execute(sql, [email]);
  return rows[0] ?? null;
}

/** Profil lengkap (tanpa hash). */
export async function findById(userId) {
  const sql = `SELECT ${BASE_COLUMNS} FROM users u
    JOIN roles r ON r.role_id = u.role_id
    WHERE u.user_id = ? LIMIT 1`;
  const [rows] = await pool.execute(sql, [userId]);
  return rows[0] ?? null;
}

/** Cari id role berdasarkan nama. */
export async function findRoleIdByName(roleName) {
  const [rows] = await pool.execute(
    'SELECT role_id FROM roles WHERE role_name = ? LIMIT 1',
    [roleName]
  );
  return rows[0]?.role_id ?? null;
}

/** Semua staf (tanpa hash). */
export async function findAll() {
  const sql = `SELECT ${BASE_COLUMNS} FROM users u
    JOIN roles r ON r.role_id = u.role_id
    ORDER BY u.joined_date ASC`;
  const [rows] = await pool.execute(sql, []);
  return rows;
}

/** User id berikutnya: USR-00N */
export async function nextUserId() {
  const [rows] = await pool.execute(
    'SELECT user_id FROM users ORDER BY user_id DESC LIMIT 1',
    []
  );
  const last = rows[0]?.user_id;
  const n = last ? Number(last.slice(-3)) + 1 : 1;
  return `USR-${String(n).padStart(3, '0')}`;
}

export async function insertUser(user) {
  const sql = `INSERT INTO users
    (user_id, full_name, email, phone, password_hash, role_id, account_status, joined_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())`;
  await pool.execute(sql, [
    user.userId, user.fullName, user.email, user.phone ?? null,
    user.passwordHash, user.roleId, user.accountStatus ?? 'Aktif',
  ]);
}

export async function emailExists(email, excludeUserId = null) {
  const sql = excludeUserId
    ? 'SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1'
    : 'SELECT user_id FROM users WHERE email = ? LIMIT 1';
  const params = excludeUserId ? [email, excludeUserId] : [email];
  const [rows] = await pool.execute(sql, params);
  return rows.length > 0;
}

/** Update profil/role/status; password opsional terpisah. */
export async function updateUser(userId, fields, roleId) {
  const sets = [];
  const params = [];
  if (fields.fullName !== undefined) { sets.push('full_name = ?'); params.push(fields.fullName); }
  if (fields.phone !== undefined) { sets.push('phone = ?'); params.push(fields.phone); }
  if (roleId !== null) { sets.push('role_id = ?'); params.push(roleId); }
  if (fields.accountStatus !== undefined) { sets.push('account_status = ?'); params.push(fields.accountStatus); }
  if (sets.length === 0) return;
  params.push(userId);
  await pool.execute(`UPDATE users SET ${sets.join(', ')} WHERE user_id = ?`, params);
}

/** Semua user + hash (untuk skrip rehash seed). */
export async function findAllWithHash() {
  const sql = `SELECT u.user_id, u.password_hash FROM users u`;
  const [rows] = await pool.execute(sql, []);
  return rows;
}

export async function updatePasswordHash(userId, hash) {
  await pool.execute('UPDATE users SET password_hash = ? WHERE user_id = ?', [hash, userId]);
}

/** Apakah user dipakai sebagai creator di orders/transactions? */
export async function hasRelations(userId) {
  const [o] = await pool.execute(
    'SELECT user_id FROM users WHERE user_id = ? AND EXISTS (SELECT 1 FROM orders WHERE created_by = ?) LIMIT 1',
    [userId, userId]
  );
  if (o.length > 0) return true;
  const [t] = await pool.execute(
    'SELECT user_id FROM users WHERE user_id = ? AND EXISTS (SELECT 1 FROM transactions WHERE created_by = ?) LIMIT 1',
    [userId, userId]
  );
  return t.length > 0;
}

export async function deactivateUser(userId) {
  await pool.execute("UPDATE users SET account_status = 'Nonaktif' WHERE user_id = ?", [userId]);
}

export async function hardDeleteUser(userId) {
  await pool.execute('DELETE FROM users WHERE user_id = ?', [userId]);
}
