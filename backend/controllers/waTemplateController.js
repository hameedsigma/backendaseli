// controllers/waTemplateController.js
import { listAll, update, reset } from '../services/waTemplateService.js';
import { ok, fail } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  return ok(res, 200, 'Daftar template', await listAll(), null);
});

export const updateOne = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  if (b.messageBody !== undefined && typeof b.messageBody !== 'string') {
    return fail(res, 422, 'messageBody harus berupa teks', 'VALIDATION_ERROR');
  }
  const result = await update(req.params.templateKey, {
    messageBody: b.messageBody,
    isActive: b.isActive,
  });
  if (result.notFound) return fail(res, 404, 'Template tidak ditemukan', 'NOT_FOUND');
  return ok(res, 200, 'Template diperbarui', result.template, null);
});

export const resetOne = asyncHandler(async (req, res) => {
  const done = await reset(req.params.templateKey);
  if (!done) return fail(res, 404, 'Template tidak ditemukan', 'NOT_FOUND');
  return ok(res, 200, 'Template dikembalikan ke default', null, null);
});
