// utils/response.js — single response envelope builder
// { success, message, data, meta }

/**
 * Success response.
 */
export function ok(res, status = 200, message = 'OK', data = null, meta = null) {
  return res.status(status).json({ success: true, message, data, meta });
}

/**
 * Failure response. `detail` (optional) is a machine-readable error code,
 * never raw SQL or stack traces.
 */
export function fail(res, status = 500, message = 'Terjadi kesalahan pada server', code = null) {
  return res.status(status).json({
    success: false,
    message,
    data: code ? { code } : null,
    meta: null,
  });
}
