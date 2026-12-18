// server.js — entry point Express
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { testConnection } from './config/db.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

// --- Middleware dasar ---
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('tiny'));

// --- Routes ---
app.use('/api/v1', apiRoutes);

// --- 404 & central error handler ---
app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(env.port, async () => {
  console.log(`[startup] Dapur Pejabat API listening on port ${env.port}`);
  const db = await testConnection();
  if (db.ok) {
    console.log(`[startup] Database pool OK (latency ${db.latencyMs}ms) -> ${env.db.host}:${env.db.port}/${env.db.database}`);
  } else {
    console.warn(`[startup] Database DOWN (${db.error}). Endpoint /health akan melaporkan degraded.`);
  }
});

// Graceful shutdown
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`[shutdown] ${signal} received`);
    server.close(() => process.exit(0));
  });
}

export default app;
