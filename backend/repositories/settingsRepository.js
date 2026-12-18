// repositories/settingsRepository.js — app_settings key-value
import { pool } from '../config/db.js';

export async function getSetting(key) {
  const [rows] = await pool.execute(
    'SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1',
    [key]
  );
  return rows[0]?.setting_value ?? null;
}

export async function getAllSettings() {
  const [rows] = await pool.execute(
    'SELECT setting_key, setting_value FROM app_settings',
    []
  );
  const out = {};
  for (const r of rows) out[r.setting_key] = r.setting_value;
  return out;
}

export async function putSetting(key, value) {
  await pool.execute(
    'INSERT INTO app_settings (setting_key, setting_value, description) VALUES (?, ?, NULL) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
    [key, value]
  );
}
