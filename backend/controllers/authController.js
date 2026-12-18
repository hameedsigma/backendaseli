// controllers/authController.js
import { login } from '../services/authService.js';
import { getUser } from '../services/userService.js';
import { ok, fail } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

export const postLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return fail(res, 400, 'Email dan password wajib diisi', 'VALIDATION_ERROR');
  }
  const result = await login(email, password);
  return ok(res, 200, 'Login berhasil', result, null);
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await getUser(req.user.userId);
  return ok(res, 200, 'Profil pengguna', user, null);
});

export const postLogout = asyncHandler(async (req, res) => {
  // Stateless JWT: client membuang token. (Blacklist in-memory = fase lanjutan.)
  return ok(res, 200, 'Logout berhasil', null, null);
});
