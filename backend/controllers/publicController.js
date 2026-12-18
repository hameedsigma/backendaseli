// controllers/publicController.js — endpoint publik (tanpa login)
import { getPublicSettings } from '../services/settingsService.js';
import { ok } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getSettings = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Pengaturan publik', await getPublicSettings(), null);
});
