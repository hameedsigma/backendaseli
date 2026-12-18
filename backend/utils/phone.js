// utils/phone.js — normalisasi nomor WA ke format 62xx

/**
 * Normalisasi nomor Indonesia ke format internasional tanpa '+'.
 * '0812-3456-7890' -> '6281234567890'; '62812...' tetap.
 * @param {string} raw
 * @returns {string} nomor ternormalisasi, atau '' bila tidak bisa diproses
 */
export function normalizePhone(raw) {
  if (!raw) return '';
  let digits = String(raw).replace(/[^0-9+]/g, '');
  digits = digits.replace(/\+/g, '');
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}
