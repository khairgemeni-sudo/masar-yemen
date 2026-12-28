import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient, Prisma } from '@prisma/client';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';
import { deduplicateRoutes, serializePublicDriver } from '../utils/serializers.js';
import { writeAuditLog } from '../lib/audit.js';

const routeItemSchema = z.object({
  fromGov: z.string().trim().min(1, 'محافظة الانطلاق مطلوبة').max(80),
  toGov: z.string().trim().min(1, 'محافظة الوصول مطلوبة').max(80),
});

const createDriverSchema = z.object({
  phone: z.string().min(1, 'رقم الهاتف مطلوب'),
  name: z.string().trim().min(2, 'اسم السائق أو المكتب مطلوب').max(120),
  vehicleType: z.string().trim().min(2, 'نوع المركبة مطلوب').max(80),
  vehicleModel: z.string().trim().max(120).optional().nullable(),
  station: z.string().trim().max(160).optional().nullable(),
  verifiedLevel: z.number().int().min(1).max(3).default(2),
  notes: z.string().trim().max(1000).optional().nullable(),
  routes: z.array(routeItemSchema).min(1, 'يجب إضافة خط سير واحد على الأقل').max(20),
});

const updateDriverSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  vehicleType: z.string().trim().min(2).max(80).optional(),
  vehicleModel: z.string().trim().max(120).optional().nullable(),
  station: z.string().trim().max(160).optional().nullable(),
  status: z.enum(['admin_verified', 'reviewed_verified', 'suspended']).optional(),
  verifiedLevel: z.number().int().min(1).max(3).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
  routes: z.array(routeItemSchema).min(1).max(20).optional(),
});

const removalRequestSchema = z.object({
  phone: z.string().min(1, 'رقم الهاتف مطلوب'),
  kind: z.enum(['privacy_removal', 'privacy_edit']).default('privacy_removal'),
  reason: z.string().trim().min(3, 'الرجاء توضيح السبب').max(200),
  details: z.string().trim().max(1500).optional().nullable(),
  requesterName: z.string().trim().max(120).optional().nullable(),
  requesterPhone: z.string().trim().max(40).optional().nullable(),
});

export const driverRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  // Public directory listing with optional filters
  fastify.get<{
    Querystring: {
      q?: string;
      fromGov?: string;
      toGov?: string;
      vehicleType?: string;
      carrier?: string;
      verifiedLevel?: string;
    };
  }>('/api/v1/drivers', async (request, reply) => {
    const { q, fromGov, toGov, vehicleType, carrier, verifiedLevel } = request.query;

    const where: Prisma.DriverWhereInput = {
      deletedAt: null,
      status: { in: ['admin_verified', 'reviewed_verified'] },
    };

    if (vehicleType?.trim()) {
      where.vehicleType = vehicleType.trim();
    }
    if (carrier?.trim()) {
      where.carrier = carrier.trim();
    }
    if (verifiedLevel && ['1', '2', '3'].includes(verifiedLevel)) {
      where.verifiedLevel = Number(verifiedLevel);
    }
    if (fromGov?.trim() || toGov?.trim()) {
      where.routes = {
        some: {
          ...(fromGov?.trim() ? { fromGov: fromGov.trim() } : {}),
          ...(toGov?.trim() ? { toGov: toGov.trim() } : {}),
        },
      };
    }
    if (q?.trim()) {
      const term = q.trim();
      const maybePhone = normalizeYemenPhone(term);
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { station: { contains: term, mode: 'insensitive' } },
        { notes: { contains: term, mode: 'insensitive' } },
        { vehicleModel: { contains: term, mode: 'insensitive' } },
        { normalizedPhone: { contains: maybePhone.valid && maybePhone.normalized ? maybePhone.normalized : term } },
      ];
    }

    const drivers = await prisma.driver.findMany({
      where,
      include: { routes: true },
      orderBy: [{ status: 'asc' }, { verifiedLevel: 'desc' }, { updatedAt: 'desc' }],
    });

    return reply.send({
      drivers: drivers.map(serializePublicDriver),
      total: drivers.length,
    });
  });

  // Admin-only direct publish (bypasses moderation queue)
  fastify.post(
    '/api/v1/drivers',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const parsed = createDriverSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات السائق غير مكتملة',
        });
      }

      const norm = normalizeYemenPhone(parsed.data.phone);
      if (!norm.valid || !norm.normalized || !norm.carrier) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const dedupRoutes = deduplicateRoutes(parsed.data.routes);
      if (dedupRoutes.length === 0) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: 'يجب تحديد خط سير واحد على الأقل',
        });
      }

      const existing = await prisma.driver.findUnique({
        where: { normalizedPhone: norm.normalized },
      });

      if (existing) {
        return reply.code(409).send({
          error: existing.status === 'suspended' ? 'PHONE_BLOCKED' : 'DUPLICATE_DRIVER',
          message:
            existing.status === 'suspended'
              ? 'هذا الرقم محظور في قاعدة البيانات'
              : existing.deletedAt
                ? 'هذا الرقم كان محذوفاً مسبقاً؛ يمكنك استعادته وتحديثه من لوحة الإدارة'
                : 'هذا الرقم مسجل مسبقاً في الدليل ولا يمكن تكراره',
          existingDriverId: existing.id,
        });
      }

      const created = await prisma.$transaction(async (tx) => {
        const driver = await tx.driver.create({
          data: {
            normalizedPhone: norm.normalized!,
            carrier: norm.carrier!,
            name: parsed.data.name,
            vehicleType: parsed.data.vehicleType,
            vehicleModel: parsed.data.vehicleModel ?? null,
            station: parsed.data.station ?? null,
            status: 'admin_verified',
            verifiedLevel: parsed.data.verifiedLevel,
            addedByRole: request.user.role,
            notes: parsed.data.notes ?? null,
            routes: {
              create: dedupRoutes,
            },
          },
          include: { routes: true },
        });

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'DRIVER_ADMIN_CREATE',
          entityType: 'driver',
          entityId: driver.id,
          metadata: {
            normalizedPhone: driver.normalizedPhone,
            verifiedLevel: driver.verifiedLevel,
            routesCount: dedupRoutes.length,
          },
        });

        return driver;
      });

      return reply.code(201).send({
        driver: serializePublicDriver(created),
        message: 'تم نشر الرقم مباشرة بشارة موثق من الإدارة',
      });
    }
  );

  // Admin-only update driver
  fastify.put<{ Params: { id: string } }>(
    '/api/v1/drivers/:id',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const parsed = updateDriverSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات التحديث غير صالحة',
        });
      }

      const existing = await prisma.driver.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({
          error: 'NOT_FOUND',
          message: 'السائق غير موجود',
        });
      }

      const dedupRoutes = parsed.data.routes ? deduplicateRoutes(parsed.data.routes) : undefined;

      const updated = await prisma.$transaction(async (tx) => {
        if (dedupRoutes) {
          await tx.driverRoute.deleteMany({ where: { driverId: existing.id } });
        }

        const driver = await tx.driver.update({
          where: { id: existing.id },
          data: {
            ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
            ...(parsed.data.vehicleType !== undefined ? { vehicleType: parsed.data.vehicleType } : {}),
            ...(parsed.data.vehicleModel !== undefined ? { vehicleModel: parsed.data.vehicleModel } : {}),
            ...(parsed.data.station !== undefined ? { station: parsed.data.station } : {}),
            ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
            ...(parsed.data.verifiedLevel !== undefined ? { verifiedLevel: parsed.data.verifiedLevel } : {}),
            ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
            ...(parsed.data.status && parsed.data.status !== 'suspended' ? { deletedAt: null } : {}),
            ...(dedupRoutes ? { routes: { create: dedupRoutes } } : {}),
          },
          include: { routes: true },
        });

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'DRIVER_ADMIN_UPDATE',
          entityType: 'driver',
          entityId: driver.id,
          metadata: {
            status: driver.status,
            verifiedLevel: driver.verifiedLevel,
            routesUpdated: Boolean(dedupRoutes),
          },
        });

        return driver;
      });

      return reply.send({ driver: updated, message: 'تم تحديث بيانات السائق بنجاح' });
    }
  );

  // Admin-only soft-delete driver (preserves Delta Sync removal propagation)
  fastify.delete<{ Params: { id: string } }>(
    '/api/v1/drivers/:id',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const existing = await prisma.driver.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({
          error: 'NOT_FOUND',
          message: 'السائق غير موجود',
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.driver.update({
          where: { id: existing.id },
          data: { deletedAt: new Date() },
        });
        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'DRIVER_SOFT_DELETE',
          entityType: 'driver',
          entityId: existing.id,
          metadata: { normalizedPhone: existing.normalizedPhone },
        });
      });

      return reply.send({ deleted: true, id: existing.id, message: 'تم حذف الرقم من الدليل العام' });
    }
  );

  // Public privacy removal/edit request
  fastify.post(
    '/api/v1/drivers/removal-request',
    {
      config: {
        rateLimit: {
          max: 15,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = removalRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات الطلب غير مكتملة',
        });
      }

      const norm = normalizeYemenPhone(parsed.data.phone);
      if (!norm.valid || !norm.normalized) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const driver = await prisma.driver.findUnique({
        where: { normalizedPhone: norm.normalized },
        select: { id: true },
      });

      const report = await prisma.report.create({
        data: {
          driverId: driver?.id ?? null,
          normalizedPhone: norm.normalized,
          kind: parsed.data.kind,
          reason: parsed.data.reason,
          details: parsed.data.details ?? null,
          reporterName: parsed.data.requesterName ?? null,
          reporterPhone: parsed.data.requesterPhone ?? norm.normalized,
          status: 'open',
        },
      });

      return reply.code(201).send({
        receipt: {
          id: report.id,
          kind: report.kind,
          status: report.status,
          createdAt: report.createdAt.toISOString(),
        },
        message: 'تم استلام طلب الخصوصية بنجاح وستقوم الإدارة بمراجعته والتنفيذ قريباً.',
      });
    }
  );
};
