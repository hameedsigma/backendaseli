// repositories/masterDataRepository.js — payment methods, bank accounts, categories
import { pool } from '../config/db.js';

// ---- Payment methods ----
export async function listPaymentMethods() {
  const [rows] = await pool.execute(
    'SELECT method_id, method_name, description, is_active FROM payment_methods ORDER BY method_id',
    []
  );
  return rows.map((r) => ({
    methodId: r.method_id, methodName: r.method_name,
    description: r.description, isActive: !!r.is_active,
  }));
}

export async function findPaymentMethod(id) {
  const [rows] = await pool.execute(
    'SELECT method_id, method_name, description, is_active FROM payment_methods WHERE method_id = ? LIMIT 1',
    [id]
  );
  return rows[0] ?? null;
}

export async function findMethodByName(name) {
  const [rows] = await pool.execute(
    'SELECT method_id, method_name, description, is_active FROM payment_methods WHERE method_name = ? LIMIT 1',
    [name]
  );
  return rows[0] ?? null;
}

export async function nextMethodId() {
  const [rows] = await pool.execute(
    'SELECT method_id FROM payment_methods ORDER BY method_id DESC LIMIT 1', []
  );
  const n = rows[0] ? Number(rows[0].method_id.slice(-3)) + 1 : 1;
  return `PM-${String(n).padStart(3, '0')}`;
}

export async function insertPaymentMethod({ methodName, description, isActive }) {
  const methodId = await nextMethodId();
  await pool.execute(
    'INSERT INTO payment_methods (method_id, method_name, description, is_active) VALUES (?, ?, ?, ?)',
    [methodId, methodName, description ?? null, isActive]
  );
  return methodId;
}

export async function updatePaymentMethod(methodId, { methodName, description, isActive }) {
  const sets = [];
  const params = [];
  if (methodName !== undefined) { sets.push('method_name = ?'); params.push(methodName); }
  if (description !== undefined) { sets.push('description = ?'); params.push(description); }
  if (isActive !== undefined) { sets.push('is_active = ?'); params.push(isActive); }
  if (sets.length === 0) return;
  params.push(methodId);
  await pool.execute(`UPDATE payment_methods SET ${sets.join(', ')} WHERE method_id = ?`, params);
}

export async function methodInUse(methodId) {
  const [rows] = await pool.execute(
    'SELECT 1 AS x FROM transactions WHERE method_id = ? LIMIT 1', [methodId]
  );
  return rows.length > 0;
}

export async function deletePaymentMethod(methodId) {
  await pool.execute('DELETE FROM payment_methods WHERE method_id = ?', [methodId]);
}

// ---- Bank accounts ----
export async function listBankAccounts() {
  const [rows] = await pool.execute(
    'SELECT account_id, bank_name, account_number, account_holder, is_active FROM bank_accounts ORDER BY account_id',
    []
  );
  return rows.map((r) => ({
    accountId: r.account_id, bankName: r.bank_name,
    accountNumber: r.account_number, accountHolder: r.account_holder,
    isActive: !!r.is_active,
  }));
}

export async function findBankAccount(accountId) {
  const [rows] = await pool.execute(
    'SELECT account_id, bank_name, account_number, account_holder, is_active FROM bank_accounts WHERE account_id = ? LIMIT 1',
    [accountId]
  );
  return rows[0] ?? null;
}

export async function insertBankAccount({ bankName, accountNumber, accountHolder, isActive }) {
  const [result] = await pool.execute(
    'INSERT INTO bank_accounts (bank_name, account_number, account_holder, is_active) VALUES (?, ?, ?, ?)',
    [bankName, accountNumber, accountHolder, isActive]
  );
  return result.insertId;
}

export async function updateBankAccount(accountId, { bankName, accountNumber, accountHolder, isActive }) {
  const sets = [];
  const params = [];
  if (bankName !== undefined) { sets.push('bank_name = ?'); params.push(bankName); }
  if (accountNumber !== undefined) { sets.push('account_number = ?'); params.push(accountNumber); }
  if (accountHolder !== undefined) { sets.push('account_holder = ?'); params.push(accountHolder); }
  if (isActive !== undefined) { sets.push('is_active = ?'); params.push(isActive); }
  if (sets.length === 0) return;
  params.push(accountId);
  await pool.execute(`UPDATE bank_accounts SET ${sets.join(', ')} WHERE account_id = ?`, params);
}

export async function deleteBankAccount(accountId) {
  await pool.execute('DELETE FROM bank_accounts WHERE account_id = ?', [accountId]);
}

// ---- Transaction categories ----
export async function listCategories() {
  const [rows] = await pool.execute(
    'SELECT category_id, category_name, description FROM transaction_categories ORDER BY category_id',
    []
  );
  return rows.map((r) => ({
    categoryId: r.category_id, categoryName: r.category_name, description: r.description,
  }));
}

export async function findCategory(categoryId) {
  const [rows] = await pool.execute(
    'SELECT category_id, category_name, description FROM transaction_categories WHERE category_id = ? LIMIT 1',
    [categoryId]
  );
  return rows[0] ?? null;
}

export async function nextCategoryId() {
  const [rows] = await pool.execute(
    'SELECT category_id FROM transaction_categories ORDER BY category_id DESC LIMIT 1', []
  );
  const n = rows[0] ? Number(rows[0].category_id.slice(-3)) + 1 : 1;
  return `CAT-${String(n).padStart(3, '0')}`;
}

export async function insertCategory({ categoryName, description }) {
  const categoryId = await nextCategoryId();
  await pool.execute(
    'INSERT INTO transaction_categories (category_id, category_name, description) VALUES (?, ?, ?)',
    [categoryId, categoryName, description ?? null]
  );
  return categoryId;
}

export async function updateCategory(categoryId, { categoryName, description }) {
  const sets = [];
  const params = [];
  if (categoryName !== undefined) { sets.push('category_name = ?'); params.push(categoryName); }
  if (description !== undefined) { sets.push('description = ?'); params.push(description); }
  if (sets.length === 0) return;
  params.push(categoryId);
  await pool.execute(`UPDATE transaction_categories SET ${sets.join(', ')} WHERE category_id = ?`, params);
}

export async function categoryInUse(categoryId) {
  const [rows] = await pool.execute(
    'SELECT 1 AS x FROM transactions WHERE category_id = ? LIMIT 1', [categoryId]
  );
  return rows.length > 0;
}

export async function deleteCategory(categoryId) {
  await pool.execute('DELETE FROM transaction_categories WHERE category_id = ?', [categoryId]);
}
