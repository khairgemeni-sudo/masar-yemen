import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import { Prisma, type PrismaClient } from '@prisma/client';
import { loadConfig, type AppConfig } from './config/env.js';
import { getPrisma } from './lib/prisma.js';
import { MAX_DOC_FILE_BYTES } from './lib/storage.js';
import { authPlugin } from './plugins/auth.js';
import { healthRoutes } from './routes/health.js';
import { authRoutes } from './routes/auth.js';
import { syncRoutes } from './routes/sync.js';
import { phoneRoutes } from './routes/phones.js';
import { driverRoutes } from './routes/drivers.js';
import { submissionRoutes } from './routes/submissions.js';
import { fareRoutes } from './routes/fares.js';
import { reportRoutes } from './routes/reports.js';
import { adminRoutes } from './routes/admin.js';
import { reviewRoutes } from './routes/reviews.js';
import { privateContactRoutes } from './routes/privateContacts.js';

export interface BuildAppOptions {
  prisma?: PrismaClient;
  config?: Partial<AppConfig>;
  logger?: boolean;
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const baseConfig = loadConfig();
  const config: AppConfig = { ...baseConfig, ...opts.config };
  const prisma = opts.prisma ?? getPrisma();

  const app = Fastify({
    logger: opts.logger ?? config.nodeEnv !== 'test',
    bodyLimit: 10 * 1024 * 1024, // Allows admin JSON imports up to 10 MB
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(null, config.nodeEnv !== 'production');
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      error: 'RATE_LIMITED',
      message: 'تم تجاوز الحد المسموح من الطلبات. الرجاء المحاولة بعد دقيقة.',
    }),
  });

  await app.register(multipart, {
    limits: {
      fileSize: MAX_DOC_FILE_BYTES,
      files: 3,
      fields: 30,
    },
  });

  await app.register(authPlugin, { secret: config.jwtSecret });

  // Central error handler mapping Prisma unique conflicts to 409
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return reply.code(409).send({
        error: 'UNIQUE_CONSTRAINT_VIOLATION',
        message: 'السجل موجود مسبقاً ولا يمكن تكراره',
      });
    }

    const statusCode =
      (error as { statusCode?: number }).statusCode &&
      (error as { statusCode?: number }).statusCode! >= 400
        ? (error as { statusCode?: number }).statusCode!
        : 500;

    if (statusCode >= 500) {
      app.log.error(error);
    }

    return reply.code(statusCode).send({
      error: statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR',
      message:
        statusCode >= 500
          ? 'حدث خطأ غير متوقع في الخادم'
          : (error as Error).message || 'الطلب غير صالح',
    });
  });

  // Register route modules
  await app.register(healthRoutes, { prisma });
  await app.register(authRoutes, { prisma });
  await app.register(syncRoutes, { prisma });
  await app.register(phoneRoutes, { prisma });
  await app.register(driverRoutes, { prisma });
  await app.register(submissionRoutes, {
    prisma,
    storageDir: config.storageDir,
    storageEncryptionKey: config.storageEncryptionKey,
  });
  await app.register(fareRoutes, { prisma });
  await app.register(reportRoutes, { prisma });
  await app.register(reviewRoutes, { prisma });
  await app.register(privateContactRoutes, { prisma });
  await app.register(adminRoutes, {
    prisma,
    storageDir: config.storageDir,
    storageEncryptionKey: config.storageEncryptionKey,
  });

  return app;
}
