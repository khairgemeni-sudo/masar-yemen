import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';

export const healthRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.get('/health', async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply.send({
        status: 'ok',
        service: 'masar-yemen-server',
        timestamp: new Date().toISOString(),
      });
    } catch {
      return reply.code(503).send({
        status: 'error',
        service: 'masar-yemen-server',
        message: 'تعذر الاتصال بقاعدة البيانات',
      });
    }
  });
};
