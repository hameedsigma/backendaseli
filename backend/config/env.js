// config/env.js — load & expose environment variables
import 'dotenv/config';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Environment variable ${name} tidak ditemukan dan tidak punya default`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(required('PORT', 3000)),
  db: {
    host: required('DB_HOST', 'localhost'),
    port: Number(required('DB_PORT', 3306)),
    user: required('DB_USER', 'root'),
    password: process.env.DB_PASSWORD ?? '',
    database: required('DB_NAME', 'dapur_pejabat_pos'),
  },
  jwt: {
    secret: required('JWT_SECRET', 'change-me-in-production'),
    expiresIn: required('JWT_EXPIRES', '8h'),
  },
};
