import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';

const createReportSchema = z.object({
  driverId: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  reason: z.string().trim().min(2, 'الرجاء تحديد سبب البلاغ').max(150),
  details: z.string().trim().max(1500).optional().nullable(),
  reporterName: z.string().trim().max(120).optional().nullable(),
  reporterPhone: z.string().trim().max(40).optional().nullable(),
});

export const reportRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.post(
    '/api/v1/reports',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = createReportSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات البلاغ غير مكتملة',
        });
      }

      let driverId = parsed.data.driverId || null;
      let normalizedPhone: string | null = null;

      if (parsed.data.phone?.trim()) {
        const norm = normalizeYemenPhone(parsed.data.phone);
        if (norm.valid && norm.normalized) {
          normalizedPhone = norm.normalized;
        }
      }

      if (driverId) {
        const driver = await prisma.driver.findUnique({
          where: { id: driverId },
          select: { id: true, normalizedPhone: true },
        });
        if (!driver) {
          driverId = null;
        } else if (!normalizedPhone) {
          normalizedPhone = driver.normalizedPhone;
        }
      } else if (normalizedPhone) {
        const driver = await prisma.driver.findUnique({
          where: { normalizedPhone },
          select: { id: true },
        });
        if (driver) {
          driverId = driver.id;
        }
      }

      const report = await prisma.report.create({
        data: {
          driverId,
          normalizedPhone,
          kind: 'complaint',
          reason: parsed.data.reason,
          details: parsed.data.details ?? null,
          reporterName: parsed.data.reporterName ?? null,
          reporterPhone: parsed.data.reporterPhone ?? null,
          status: 'open',
        },
      });

      return reply.code(201).send({
        receipt: {
          id: report.id,
          status: report.status,
          createdAt: report.createdAt.toISOString(),
        },
        message: 'تم إرسال البلاغ بنجاح وسيتم التحقق منه من قبل الإدارة.',
      });
    }
  );
};
