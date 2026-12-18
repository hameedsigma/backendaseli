// middleware/errorHandler.js — central error handler.
// Details are logged to console only; the client gets a generic
// Indonesian message in the envelope.

export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: 'Endpoint tidak ditemukan',
    data: null,
    meta: null,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status ?? 500;

  // Safe log: never print SQL or stack to the response
  console.error(`[error] ${req.method} ${req.originalUrl} -> ${status}`, {
    name: err.name,
    code: err.code,
    message: err.message,
  });

  const message =
    status < 500 && err.message
      ? err.message
      : 'Terjadi kesalahan pada server';

  return res.status(status).json({
    success: false,
    message,
    data: status < 500 && err.code ? { code: err.code } : null,
    meta: null,
  });
}
