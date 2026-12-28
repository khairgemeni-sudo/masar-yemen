import 'dotenv/config';
import path from 'node:path';

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  storageDir: string;
  storageEncryptionKey: string;
  corsOrigins: string[];
}

export function loadConfig(): AppConfig {
  const storageDirRaw = process.env.STORAGE_DIR || './storage/private-docs';
  const corsRaw = process.env.CORS_ORIGIN || 'http://localhost:3000';

  return {
    port: Number(process.env.PORT || 4000),
    host: process.env.HOST || '0.0.0.0',
    nodeEnv: process.env.NODE_ENV || 'development',
    databaseUrl:
      process.env.DATABASE_URL ||
      'postgresql://masar:masar_dev_pass@localhost:5432/masar_yemen?schema=public',
    jwtSecret:
      process.env.JWT_SECRET ||
      'masar-yemen-dev-jwt-secret-key-2026-change-in-production',
    storageDir: path.isAbsolute(storageDirRaw)
      ? storageDirRaw
      : path.resolve(process.cwd(), storageDirRaw),
    storageEncryptionKey:
      process.env.STORAGE_ENCRYPTION_KEY ||
      'masar-yemen-dev-storage-encryption-key-2026-change-in-prod',
    corsOrigins: corsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
