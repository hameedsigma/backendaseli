// services/waTemplateService.js — fillTemplate + list/update/reset
import { listTemplates, findByKey, updateBody, resetBody, DEFAULT_TEMPLATES } from '../repositories/waTemplateRepository.js';

const SUPPORTED_VARS = ['{nama}', '{id_pesanan}', '{detail}', '{porsi}', '{tanggal}', '{waktu}', '{total}', '{status}', '{alasan}'];

/** Ganti semua variabel {xxx} pada body. (Port logika src/whatsapp.js) */
export function fillTemplate(body, vars) {
  if (!body) return '';
  let out = body;
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined || value === null) continue;
    out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}

export function availableVarsFor(key) {
  const defaults = {
    contact: ['{nama}', '{id_pesanan}'],
    orderApproved: ['{nama}', '{id_pesanan}', '{detail}', '{porsi}', '{tanggal}', '{waktu}', '{total}'],
    orderRejected: ['{nama}', '{id_pesanan}', '{alasan}'],
    paymentVerified: ['{nama}', '{id_pesanan}'],
    orderReady: ['{nama}', '{id_pesanan}', '{detail}', '{porsi}', '{tanggal}', '{waktu}'],
    statusUpdate: ['{nama}', '{id_pesanan}', '{status}'],
  };
  return defaults[key] ?? SUPPORTED_VARS;
}

export async function listAll() {
  const rows = await listTemplates();
  return rows.map((r) => ({
    ...r,
    availableVars: availableVarsFor(r.templateKey),
  }));
}

export async function getByKey(key) {
  return findByKey(key);
}

export async function update(key, { messageBody, isActive }) {
  const existing = await findByKey(key);
  if (!existing) return { notFound: true };
  await updateBody(key, { messageBody, isActive });
  return { notFound: false, template: await findByKey(key) };
}

export async function reset(key) {
  const existing = await findByKey(key);
  if (!existing) return false;
  return resetBody(key);
}
