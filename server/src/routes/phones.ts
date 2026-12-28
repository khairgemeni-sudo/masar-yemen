import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { normalizeYemenPhone } from '../utils/phone.js';
import { serializePublicDriver } from '../utils/serializers.js';

export const phoneRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.get<{ Querystring: { phone?: string } }>(
    '/api/v1/phones/check',
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const rawPhone = request.query.phone || '';
      const norm = normalizeYemenPhone(rawPhone);

      if (!norm.valid || !norm.normalized) {
        return reply.send({
          valid: false,
          status: 'invalid',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const [existingDriver, pendingSubmission] = await Promise.all([
        prisma.driver.findUnique({
          where: { normalizedPhone: norm.normalized },
          include: { routes: true },
        }),
        prisma.pendingSubmission.findFirst({
          where: {
            normalizedPhone: norm.normalized,
            status: 'pending',
            requestType: { in: ['customer_add', 'driver_verify'] },
          },
          select: { id: true, requestType: true, createdAt: true },
        }),
      ]);

      if (existingDriver) {
        if (existingDriver.status === 'suspended') {
          return reply.send({
            valid: true,
            normalized: norm.normalized,
            international: norm.international,
            formatted: norm.formatted,
            carrier: norm.carrier,
            status: 'blocked',
            message: 'هذا الرقم محظور في الدليل ولا يمكن إعادة إضافته.',
          });
        }

        if (existingDriver.deletedAt === null) {
          return reply.send({
            valid: true,
            normalized: norm.normalized,
            international: norm.international,
            formatted: norm.formatted,
            carrier: norm.carrier,
            status: 'exists_verified',
            message:
              'هذا الرقم موجود وموثق مسبقاً في الدليل. يمكنك اقتراح إضافة خط جديد أو تحديث بياناته.',
            suggestion: 'update_suggestion',
            driver: serializePublicDriver(existingDriver),
          });
        }
      }

      if (pendingSubmission) {
        return reply.send({
          valid: true,
          normalized: norm.normalized,
          international: norm.international,
          formatted: norm.formatted,
          carrier: norm.carrier,
          status: 'pending_review',
          message: 'هذا الرقم قيد المراجعة حالياً من قبل الإدارة.',
        });
      }

      return reply.send({
        valid: true,
        normalized: norm.normalized,
        international: norm.international,
        formatted: norm.formatted,
        carrier: norm.carrier,
        status: 'available',
        message: 'الرقم متاح ويمكن إضافته إلى الدليل.',
      });
    }
  );
};
