import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { serializePublicFare } from '../utils/serializers.js';
import { writeAuditLog } from '../lib/audit.js';

const fareSchema = z.object({
  fromGov: z.string().trim().min(1, 'محافظة الانطلاق مطلوبة').max(80),
  toGov: z.string().trim().min(1, 'محافظة الوصول مطلوبة').max(80),
  busPrice: z.number().int().min(0, 'سعر الباص غير صالح'),
  carPrice: z.number().int().min(0, 'سعر الصالون غير صالح'),
  privatePrice: z.number().int().min(0, 'سعر المشوار الخاص غير صالح'),
  currencyType: z.enum(['YER_ADEN', 'YER_SANAA', 'SAR']),
  sourceNote: z.string().trim().max(300).optional().nullable(),
  isInternational: z.boolean().default(false),
});

const fareUpdateSchema = fareSchema.partial();

export const fareRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.get<{
    Querystring: { fromGov?: string; toGov?: string; currencyType?: string };
  }>('/api/v1/fares', async (request, reply) => {
    const { fromGov, toGov, currencyType } = request.query;

    const fares = await prisma.fare.findMany({
      where: {
        deletedAt: null,
        ...(fromGov?.trim() ? { fromGov: fromGov.trim() } : {}),
        ...(toGov?.trim() ? { toGov: toGov.trim() } : {}),
        ...(currencyType && ['YER_ADEN', 'YER_SANAA', 'SAR'].includes(currencyType)
          ? { currencyType: currencyType as 'YER_ADEN' | 'YER_SANAA' | 'SAR' }
          : {}),
      },
      orderBy: [{ isInternational: 'asc' }, { fromGov: 'asc' }, { toGov: 'asc' }],
    });

    return reply.send({ fares: fares.map(serializePublicFare) });
  });

  fastify.post(
    '/api/v1/admin/fares',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const parsed = fareSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات التسعيرة غير صالحة',
        });
      }

      const fare = await prisma.$transaction(async (tx) => {
        const saved = await tx.fare.upsert({
          where: {
            fromGov_toGov_currencyType: {
              fromGov: parsed.data.fromGov,
              toGov: parsed.data.toGov,
              currencyType: parsed.data.currencyType,
            },
          },
          update: {
            busPrice: parsed.data.busPrice,
            carPrice: parsed.data.carPrice,
            privatePrice: parsed.data.privatePrice,
            sourceNote: parsed.data.sourceNote ?? null,
            isInternational: parsed.data.isInternational,
            deletedAt: null,
          },
          create: {
            ...parsed.data,
            sourceNote: parsed.data.sourceNote ?? null,
          },
        });

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'FARE_UPSERT',
          entityType: 'fare',
          entityId: saved.id,
          metadata: {
            fromGov: saved.fromGov,
            toGov: saved.toGov,
            currencyType: saved.currencyType,
          },
        });

        return saved;
      });

      return reply.code(201).send({ fare: serializePublicFare(fare) });
    }
  );

  fastify.put<{ Params: { id: string } }>(
    '/api/v1/admin/fares/:id',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const parsed = fareUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات التحديث غير صالحة',
        });
      }

      const existing = await prisma.fare.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({
          error: 'NOT_FOUND',
          message: 'التسعيرة غير موجودة',
        });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const fare = await tx.fare.update({
          where: { id: existing.id },
          data: {
            ...parsed.data,
            deletedAt: null,
          },
        });

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'FARE_UPDATE',
          entityType: 'fare',
          entityId: fare.id,
          metadata: {
            fromGov: fare.fromGov,
            toGov: fare.toGov,
            currencyType: fare.currencyType,
          },
        });

        return fare;
      });

      return reply.send({ fare: serializePublicFare(updated) });
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    '/api/v1/admin/fares/:id',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const existing = await prisma.fare.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({
          error: 'NOT_FOUND',
          message: 'التسعيرة غير موجودة',
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.fare.update({
          where: { id: existing.id },
          data: { deletedAt: new Date() },
        });
        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'FARE_DELETE',
          entityType: 'fare',
          entityId: existing.id,
          metadata: { fromGov: existing.fromGov, toGov: existing.toGov },
        });
      });

      return reply.send({ deleted: true, id: existing.id });
    }
  );
};
