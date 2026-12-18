// middleware/validate.js — validator input manual (tanpa dependency tambahan)
import { fail } from '../utils/response.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function bad(res, field, message) {
  return fail(res, 422, message ?? `Field ${field} tidak valid`, 'VALIDATION_ERROR');
}

export const rules = {
  email: (v) => typeof v === 'string' && EMAIL_RE.test(v.trim()) ? v.trim() : undefined,
  required: (v) => (typeof v === 'string' ? v.trim() : v) || undefined,
  int: (v) => Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : undefined,
  positiveInt: (v) => Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined,
  isoDate: (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined),
  time: (v) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v) ? v : undefined),
  bool: (v) => (typeof v === 'boolean' ? v : v === 'true' ? true : v === 'false' ? false : undefined),
  enum: (...values) => (v) => (values.includes(v) ? v : undefined),
};

/** Kumpulkan field; return {values, errors} */
export function collect(body, spec) {
  const values = {};
  const errors = [];
  for (const [field, { rule, required = false, label }] of Object.entries(spec)) {
    const raw = body[field];
    const value = raw === undefined ? undefined : rule(raw);
    if (value === undefined || value === null || value === '') {
      if (required) errors.push(`${label ?? field} wajib diisi`);
    } else {
      values[field] = value;
    }
  }
  return { values, errors };
}
