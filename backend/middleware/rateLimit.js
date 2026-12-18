// middleware/rateLimit.js — limiter login & form publik
import rateLimit from 'express-rate-limit';

export const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan login, coba lagi dalam 1 menit',
    data: { code: 'RATE_LIMITED' },
    meta: null,
  },
});

export const publicFormLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak permintaan, coba lagi dalam 1 menit',
    data: { code: 'RATE_LIMITED' },
    meta: null,
  },
});
