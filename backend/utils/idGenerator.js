// utils/idGenerator.js — DP-YYMMDD-NNN / TRX-YYMMDD-NNN generator
// Counter harian via query MAX pada ID yang diawali prefix+tanggal hari ini.
// Semua query prepared; identifier tabel/kolom dikunci internal (bukan dari input).

function todayStamp() {
  // Asia/Jakarta local date used for the YYMMDD part
  const now = new Date();
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const yy = String(jakarta.getUTCFullYear()).slice(2);
  const mm = String(jakarta.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(jakarta.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

/**
 * Generate next ID for a table.
 * @param {import('mysql2/promise').Connection} conn - active connection (works inside transactions)
 * @param {'orders'|'transactions'} table - target table (whitelisted)
 * @param {'DP'|'TRX'} prefix
 * @returns {Promise<string>}
 */
async function generateId(conn, table, prefix) {
  const stamp = todayStamp();
  const pattern = `${prefix}-${stamp}-%`;

  // Column name is fixed per table (whitelist, never from input)
  const idColumn = table === 'orders' ? 'order_id' : 'transaction_id';

  const sql = `SELECT ${idColumn} AS id FROM ${table} WHERE ${idColumn} LIKE ? ORDER BY id DESC LIMIT 1`;
  const [rows] = await conn.execute(sql, [pattern]);

  let next = 1;
  if (rows.length > 0) {
    const current = Number(rows[0].id.slice(-3));
    if (Number.isFinite(current)) next = current + 1;
  }
  return `${prefix}-${stamp}-${String(next).padStart(3, '0')}`;
}

/** Next order ID: DP-YYMMDD-NNN */
export function generateOrderId(conn) {
  return generateId(conn, 'orders', 'DP');
}

/** Next transaction ID: TRX-YYMMDD-NNN */
export function generateTrxId(conn) {
  return generateId(conn, 'transactions', 'TRX');
}
