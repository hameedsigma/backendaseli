// middleware/auth.js — verify Bearer JWT -> req.user
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Token tidak ditemukan',
      data: { code: 'AUTH_MISSING' },
      meta: null,
    });
  }

  try {
    const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
    req.user = { userId: payload.sub, role: payload.role };
    return next();
  } catch (err) {
    const expired = err.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      message: expired ? 'Token kedaluwarsa' : 'Token tidak valid',
      data: { code: expired ? 'AUTH_EXPIRED' : 'AUTH_INVALID' },
      meta: null,
    });
  }
}
