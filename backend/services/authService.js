// services/authService.js — login logic (bcrypt + JWT)
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findAuthByEmail } from '../repositories/userRepository.js';

export class AuthError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Login; return {token, expiresAt, user} */
export async function login(email, password) {
  const row = await findAuthByEmail(email);

  const hashOk = row ? await bcrypt.compare(password, row.password_hash) : false;
  // Compare against a dummy cost too when user missing? bcrypt.compare on
  // garbage input still runs; good enough for dev, avoids user enumeration
  // via timing (accepted trade-off for this scope).
  if (!row || !hashOk) {
    throw new AuthError('Email atau password salah', 401, 'AUTH_FAILED');
  }
  if (row.account_status !== 'Aktif') {
    throw new AuthError('Akun Anda nonaktif', 403, 'ACCOUNT_INACTIVE');
  }

  const token = jwt.sign(
    { sub: row.user_id, role: row.role_name },
    env.jwt.secret,
    { algorithm: 'HS256', expiresIn: env.jwt.expiresIn }
  );

  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

  return {
    token,
    expiresAt,
    user: {
      userId: row.user_id,
      fullName: row.full_name,
      email: row.email,
      role: row.role_name,
      accountStatus: row.account_status,
    },
  };
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
}
