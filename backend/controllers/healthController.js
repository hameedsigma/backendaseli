// controllers/healthController.js
import { testConnection } from '../config/db.js';
import { ok } from '../utils/response.js';
import asyncHandler from '../utils/asyncHandler.js';

const VERSION = '1.0.0';

export const getHealth = asyncHandler(async (req, res) => {
  const db = await testConnection();

  const data = {
    status: db.ok ? 'ok' : 'degraded',
    database: db.ok ? 'connected' : 'down',
    latencyMs: db.ok ? db.latencyMs : -1,
    version: VERSION,
  };

  const message = db.ok
    ? 'Service healthy'
    : 'Service berjalan namun database tidak terhubung';

  // FR-12 / NFR-10: graceful — 200 dengan status degraded saat DB down
  return ok(res, 200, message, data, null);
});
