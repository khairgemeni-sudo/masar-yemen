import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient, SubmissionStatus, SubmissionRequestType, ReportStatus, ReportKind } from '@prisma/client';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';
import { deduplicateRoutes } from '../utils/serializers.js';
import { readPrivateFile, type StoredPrivateDoc } from '../lib/storage.js';
import { writeAuditLog } from '../lib/audit.js';

const decisionSchema = z.object({
  decision: z.enum([
    'approve_official',
    'approve_standard',
    'merge_with_existing',
    'reject',
    'block',
  ]),
  rejectionReason: z.string().trim().max(500).optional().nullable(),
  verifiedLevel: z.number().int().min(1).max(3).optional(),
  overrideNotes: z.string().trim().max(1000).optional().nullable(),
});

const reportPatchSchema = z.object({
  status: z.enum(['open', 'in_review', 'resolved', 'dismissed']),
  resolutionNote: z.string().trim().max(500).optional().nullable(),
  applyAction: z.enum(['none', 'suspend_driver', 'soft_delete_driver']).default('none'),
});

const importPayloadSchema = z.object({
  drivers: z
    .array(
      z.object({
        normalizedPhone: z.string().min(1),
        name: z.string().trim().min(2).max(120),
        vehicleType: z.string().trim().min(2).max(80),
        vehicleModel: z.string().trim().max(120).optional().nullable(),
        station: z.string().trim().max(160).optional().nullable(),
        status: z.enum(['admin_verified', 'reviewed_verified', 'suspended']).default('admin_verified'),
        verifiedLevel: z.number().int().min(1).max(3).default(2),
        notes: z.string().trim().max(1000).optional().nullable(),
        routes: z.array(z.object({ fromGov: z.string().min(1), toGov: z.string().min(1) })).default([]),
      })
    )
    .default([]),
  fares: z
    .array(
      z.object({
        fromGov: z.string().trim().min(1),
        toGov: z.string().trim().min(1),
        busPrice: z.number().int().min(0),
        carPrice: z.number().int().min(0),
        privatePrice: z.number().int().min(0),
        currencyType: z.enum(['YER_ADEN', 'YER_SANAA', 'SAR']),
        sourceNote: z.string().trim().max(300).optional().nullable(),
        isInternational: z.boolean().default(false),
      })
    )
    .default([]),
});

interface SubmissionPayloadData {
  name?: string;
  carrier?: string;
  vehicleType?: string;
  vehicleModel?: string | null;
  plateNumber?: string | null;
  station?: string | null;
  notes?: string | null;
  routes?: Array<{ fromGov: string; toGov: string }>;
  requestedLevel?: number;
}

interface AdminRouteOptions {
  prisma: PrismaClient;
  storageDir: string;
  storageEncryptionKey: string;
}

export const adminRoutes: FastifyPluginAsync<AdminRouteOptions> = async (
  fastify,
  { prisma, storageDir, storageEncryptionKey }
) => {
  fastify.get(
    '/api/v1/admin/stats',
    { preHandler: [fastify.requireStaff] },
    async (_request, reply) => {
      const [
        totalDrivers,
        adminVerifiedDrivers,
        suspendedDrivers,
        pendingSubmissions,
        openReports,
        privacyRequests,
        totalFares,
      ] = await Promise.all([
        prisma.driver.count({ where: { deletedAt: null, status: { not: 'suspended' } } }),
        prisma.driver.count({ where: { deletedAt: null, status: 'admin_verified' } }),
        prisma.driver.count({ where: { status: 'suspended' } }),
        prisma.pendingSubmission.count({ where: { status: 'pending' } }),
        prisma.report.count({ where: { status: { in: ['open', 'in_review'] }, kind: 'complaint' } }),
        prisma.report.count({
          where: { status: { in: ['open', 'in_review'] }, kind: { in: ['privacy_removal', 'privacy_edit'] } },
        }),
        prisma.fare.count({ where: { deletedAt: null } }),
      ]);

      return reply.send({
        totalDrivers,
        adminVerifiedDrivers,
        suspendedDrivers,
        pendingSubmissions,
        openReports,
        privacyRequests,
        totalFares,
      });
    }
  );

  fastify.get<{ Querystring: { status?: string; includeDeleted?: string } }>(
    '/api/v1/admin/drivers',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const includeDeleted = request.query.includeDeleted === 'true';
      const statusFilter = request.query.status;

      const drivers = await prisma.driver.findMany({
        where: {
          ...(includeDeleted ? {} : { deletedAt: null }),
          ...(statusFilter && ['admin_verified', 'reviewed_verified', 'suspended'].includes(statusFilter)
            ? { status: statusFilter as 'admin_verified' | 'reviewed_verified' | 'suspended' }
            : {}),
        },
        include: { routes: true },
        orderBy: { updatedAt: 'desc' },
      });

      return reply.send({ drivers });
    }
  );

  fastify.get<{ Querystring: { status?: string; requestType?: string } }>(
    '/api/v1/admin/submissions',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const { status, requestType } = request.query;

      const submissions = await prisma.pendingSubmission.findMany({
        where: {
          ...(status && ['pending', 'approved', 'merged', 'rejected'].includes(status)
            ? { status: status as SubmissionStatus }
            : {}),
          ...(requestType &&
          ['customer_add', 'driver_verify', 'update_suggestion'].includes(requestType)
            ? { requestType: requestType as SubmissionRequestType }
            : {}),
        },
        include: {
          reviewedBy: { select: { id: true, name: true, role: true } },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      });

      // Attach matching existing driver summary so moderators can inspect merges easily
      const phones = Array.from(new Set(submissions.map((s) => s.normalizedPhone)));
      const existingDrivers = phones.length
        ? await prisma.driver.findMany({
            where: { normalizedPhone: { in: phones } },
            include: { routes: true },
          })
        : [];
      const driverByPhone = new Map(existingDrivers.map((d) => [d.normalizedPhone, d]));

      return reply.send({
        submissions: submissions.map((s) => ({
          ...s,
          existingDriver: driverByPhone.get(s.normalizedPhone) ?? null,
        })),
      });
    }
  );

  fastify.post<{ Params: { id: string } }>(
    '/api/v1/admin/submissions/:id/decision',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const parsed = decisionSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'قرار المراجعة غير صالح',
        });
      }

      const submission = await prisma.pendingSubmission.findUnique({
        where: { id: request.params.id },
      });

      if (!submission) {
        return reply.code(404).send({
          error: 'NOT_FOUND',
          message: 'الطلب غير موجود',
        });
      }

      if (submission.status !== 'pending') {
        return reply.code(409).send({
          error: 'ALREADY_REVIEWED',
          message: 'تمت مراجعة هذا الطلب مسبقاً',
        });
      }

      const payload = (submission.payloadJson || {}) as SubmissionPayloadData;
      const norm = normalizeYemenPhone(submission.normalizedPhone);
      const carrier = payload.carrier || norm.carrier || 'غير محدد';
      const routes = deduplicateRoutes(payload.routes || []);
      const { decision, rejectionReason, verifiedLevel, overrideNotes } = parsed.data;

      if (decision === 'reject' && !rejectionReason?.trim()) {
        return reply.code(400).send({
          error: 'REASON_REQUIRED',
          message: 'يجب كتابة سبب الرفض',
        });
      }

      try {
        const result = await prisma.$transaction(async (tx) => {
          const existingDriver = await tx.driver.findUnique({
            where: { normalizedPhone: submission.normalizedPhone },
          });

          if (decision === 'approve_official' || decision === 'approve_standard') {
            if (existingDriver && existingDriver.deletedAt === null) {
              throw Object.assign(
                new Error('الرقم موجود مسبقاً في الدليل؛ استخدم خيار "دمج مع سجل موجود"'),
                { statusCode: 409, code: 'USE_MERGE' }
              );
            }

            const status =
              decision === 'approve_official' ? 'admin_verified' : 'reviewed_verified';
            const level =
              verifiedLevel ??
              (decision === 'approve_official'
                ? Math.max(payload.requestedLevel || 2, 2)
                : payload.requestedLevel || 1);

            const notesParts = [overrideNotes ?? payload.notes ?? null];
            if (payload.plateNumber) {
              notesParts.push(`لوحة المركبة: ${payload.plateNumber}`);
            }
            const combinedNotes = notesParts.filter(Boolean).join(' | ') || null;

            const driver = existingDriver
              ? await tx.driver.update({
                  where: { id: existingDriver.id },
                  data: {
                    name: payload.name || existingDriver.name,
                    carrier,
                    vehicleType: payload.vehicleType || existingDriver.vehicleType,
                    vehicleModel: payload.vehicleModel ?? existingDriver.vehicleModel,
                    station: payload.station ?? existingDriver.station,
                    status,
                    verifiedLevel: level,
                    notes: combinedNotes,
                    deletedAt: null,
                  },
                  include: { routes: true },
                })
              : await tx.driver.create({
                  data: {
                    normalizedPhone: submission.normalizedPhone,
                    carrier,
                    name: payload.name || 'سائق موثق',
                    vehicleType: payload.vehicleType || 'سيارة صغيرة (خصوصي)',
                    vehicleModel: payload.vehicleModel ?? null,
                    station: payload.station ?? null,
                    status,
                    verifiedLevel: level,
                    addedByRole: request.user.role,
                    notes: combinedNotes,
                    routes: routes.length > 0 ? { create: routes } : undefined,
                  },
                  include: { routes: true },
                });

            if (existingDriver && routes.length > 0) {
              for (const r of routes) {
                await tx.driverRoute.upsert({
                  where: {
                    driverId_fromGov_toGov: {
                      driverId: driver.id,
                      fromGov: r.fromGov,
                      toGov: r.toGov,
                    },
                  },
                  update: {},
                  create: { driverId: driver.id, fromGov: r.fromGov, toGov: r.toGov },
                });
              }
            }

            const updatedSubmission = await tx.pendingSubmission.update({
              where: { id: submission.id },
              data: {
                status: 'approved',
                reviewedById: request.user.sub,
                reviewedAt: new Date(),
              },
            });

            await writeAuditLog(tx, {
              actorId: request.user.sub,
              actorRole: request.user.role,
              action:
                decision === 'approve_official'
                  ? 'SUBMISSION_APPROVE_OFFICIAL'
                  : 'SUBMISSION_APPROVE_STANDARD',
              entityType: 'pending_submission',
              entityId: submission.id,
              metadata: {
                normalizedPhone: submission.normalizedPhone,
                driverId: driver.id,
                verifiedLevel: level,
              },
            });

            return { submission: updatedSubmission, driver };
          }

          if (decision === 'merge_with_existing') {
            if (!existingDriver) {
              throw Object.assign(
                new Error('لا يوجد سائق حالي بهذا الرقم لدمج التحديث معه'),
                { statusCode: 404, code: 'DRIVER_NOT_FOUND' }
              );
            }

            for (const r of routes) {
              await tx.driverRoute.upsert({
                where: {
                  driverId_fromGov_toGov: {
                    driverId: existingDriver.id,
                    fromGov: r.fromGov,
                    toGov: r.toGov,
                  },
                },
                update: {},
                create: { driverId: existingDriver.id, fromGov: r.fromGov, toGov: r.toGov },
              });
            }

            const mergedDriver = await tx.driver.update({
              where: { id: existingDriver.id },
              data: {
                vehicleModel: payload.vehicleModel || existingDriver.vehicleModel,
                station: payload.station || existingDriver.station,
                notes: overrideNotes || existingDriver.notes,
                verifiedLevel: verifiedLevel ?? existingDriver.verifiedLevel,
                deletedAt: null,
              },
              include: { routes: true },
            });

            const updatedSubmission = await tx.pendingSubmission.update({
              where: { id: submission.id },
              data: {
                status: 'merged',
                reviewedById: request.user.sub,
                reviewedAt: new Date(),
              },
            });

            await writeAuditLog(tx, {
              actorId: request.user.sub,
              actorRole: request.user.role,
              action: 'SUBMISSION_MERGE',
              entityType: 'pending_submission',
              entityId: submission.id,
              metadata: {
                normalizedPhone: submission.normalizedPhone,
                driverId: mergedDriver.id,
                addedRoutesCount: routes.length,
              },
            });

            return { submission: updatedSubmission, driver: mergedDriver };
          }

          if (decision === 'block') {
            const blockedDriver = await tx.driver.upsert({
              where: { normalizedPhone: submission.normalizedPhone },
              update: {
                status: 'suspended',
                notes: rejectionReason || 'رقم محظور من قبل الإدارة',
              },
              create: {
                normalizedPhone: submission.normalizedPhone,
                carrier,
                name: payload.name || 'رقم محظور',
                vehicleType: payload.vehicleType || 'غير محدد',
                status: 'suspended',
                verifiedLevel: 1,
                addedByRole: request.user.role,
                notes: rejectionReason || 'رقم محظور من قبل الإدارة',
              },
            });

            const updatedSubmission = await tx.pendingSubmission.update({
              where: { id: submission.id },
              data: {
                status: 'rejected',
                rejectionReason: rejectionReason || 'تم حظر الرقم',
                reviewedById: request.user.sub,
                reviewedAt: new Date(),
              },
            });

            await writeAuditLog(tx, {
              actorId: request.user.sub,
              actorRole: request.user.role,
              action: 'SUBMISSION_BLOCK_PHONE',
              entityType: 'pending_submission',
              entityId: submission.id,
              metadata: {
                normalizedPhone: submission.normalizedPhone,
                driverId: blockedDriver.id,
                reason: rejectionReason || 'تم حظر الرقم',
              },
            });

            return { submission: updatedSubmission, driver: blockedDriver };
          }

          // decision === 'reject'
          const updatedSubmission = await tx.pendingSubmission.update({
            where: { id: submission.id },
            data: {
              status: 'rejected',
              rejectionReason: rejectionReason?.trim() || 'مرفوض',
              reviewedById: request.user.sub,
              reviewedAt: new Date(),
            },
          });

          await writeAuditLog(tx, {
            actorId: request.user.sub,
            actorRole: request.user.role,
            action: 'SUBMISSION_REJECT',
            entityType: 'pending_submission',
            entityId: submission.id,
            metadata: {
              normalizedPhone: submission.normalizedPhone,
              reason: rejectionReason?.trim() || 'مرفوض',
            },
          });

          return { submission: updatedSubmission, driver: null };
        });

        return reply.send({ ...result, message: 'تم تنفيذ قرار المراجعة وتوثيقه في السجل' });
      } catch (err) {
        const customErr = err as Error & { statusCode?: number; code?: string };
        if (customErr.statusCode) {
          return reply.code(customErr.statusCode).send({
            error: customErr.code || 'CONFLICT',
            message: customErr.message,
          });
        }
        throw err;
      }
    }
  );

  // Decrypt and stream private verification attachment (admin/staff only)
  fastify.get<{ Params: { fileId: string } }>(
    '/api/v1/admin/files/:fileId',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const { fileId } = request.params;

      // Look up metadata in pending submissions to return accurate Content-Type
      const submissions = await prisma.pendingSubmission.findMany({
        where: { docUrlsPrivate: { not: undefined } },
        select: { id: true, docUrlsPrivate: true },
      });

      let matchedDoc: StoredPrivateDoc | undefined;
      for (const s of submissions) {
        if (Array.isArray(s.docUrlsPrivate)) {
          const found = (s.docUrlsPrivate as unknown as StoredPrivateDoc[]).find(
            (doc) => doc && doc.fileId === fileId
          );
          if (found) {
            matchedDoc = found;
            break;
          }
        }
      }

      try {
        const buffer = await readPrivateFile(storageDir, storageEncryptionKey, fileId);
        reply.header('Content-Type', matchedDoc?.mimeType || 'application/octet-stream');
        reply.header('Cache-Control', 'no-store, private');
        if (matchedDoc?.originalName) {
          reply.header(
            'Content-Disposition',
            `inline; filename*=UTF-8''${encodeURIComponent(matchedDoc.originalName)}`
          );
        }
        return reply.send(buffer);
      } catch (err) {
        const customErr = err as NodeJS.ErrnoException & { statusCode?: number };
        if (customErr.code === 'ENOENT') {
          return reply.code(404).send({
            error: 'FILE_NOT_FOUND',
            message: 'الملف غير موجود',
          });
        }
        if (customErr.statusCode === 400) {
          return reply.code(400).send({
            error: 'INVALID_FILE_ID',
            message: customErr.message,
          });
        }
        throw err;
      }
    }
  );

  fastify.get<{ Querystring: { kind?: string; status?: string } }>(
    '/api/v1/admin/reports',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const { kind, status } = request.query;

      const reports = await prisma.report.findMany({
        where: {
          ...(kind && ['complaint', 'privacy_removal', 'privacy_edit'].includes(kind)
            ? { kind: kind as ReportKind }
            : {}),
          ...(status && ['open', 'in_review', 'resolved', 'dismissed'].includes(status)
            ? { status: status as ReportStatus }
            : {}),
        },
        include: {
          driver: {
            select: {
              id: true,
              name: true,
              normalizedPhone: true,
              status: true,
              deletedAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      return reply.send({ reports });
    }
  );

  fastify.patch<{ Params: { id: string } }>(
    '/api/v1/admin/reports/:id',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const parsed = reportPatchSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات تحديث البلاغ غير صالحة',
        });
      }

      const existing = await prisma.report.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({
          error: 'NOT_FOUND',
          message: 'البلاغ غير موجود',
        });
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (existing.driverId && parsed.data.applyAction === 'suspend_driver') {
          await tx.driver.update({
            where: { id: existing.driverId },
            data: { status: 'suspended' },
          });
        } else if (existing.driverId && parsed.data.applyAction === 'soft_delete_driver') {
          await tx.driver.update({
            where: { id: existing.driverId },
            data: { deletedAt: new Date() },
          });
        }

        const report = await tx.report.update({
          where: { id: existing.id },
          data: {
            status: parsed.data.status,
            resolutionNote: parsed.data.resolutionNote ?? existing.resolutionNote,
          },
        });

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'REPORT_UPDATE',
          entityType: 'report',
          entityId: report.id,
          metadata: {
            status: parsed.data.status,
            applyAction: parsed.data.applyAction,
            driverId: existing.driverId,
          },
        });

        return report;
      });

      return reply.send({ report: updated });
    }
  );

  fastify.get<{ Querystring: { limit?: string } }>(
    '/api/v1/admin/audit-logs',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const limit = Math.min(Math.max(Number(request.query.limit || 100), 1), 300);
      const logs = await prisma.auditLog.findMany({
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, name: true, phone: true, role: true } },
        },
      });
      return reply.send({ logs });
    }
  );

  // Admin-only JSON export (drivers + routes + fares)
  fastify.get(
    '/api/v1/admin/export',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const [drivers, fares] = await Promise.all([
        prisma.driver.findMany({
          where: { deletedAt: null },
          include: { routes: true },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.fare.findMany({
          where: { deletedAt: null },
          orderBy: [{ isInternational: 'asc' }, { fromGov: 'asc' }],
        }),
      ]);

      await writeAuditLog(prisma, {
        actorId: request.user.sub,
        actorRole: request.user.role,
        action: 'DATA_EXPORT',
        entityType: 'system',
        metadata: { driversCount: drivers.length, faresCount: fares.length },
      });

      return reply.send({
        exportedAt: new Date().toISOString(),
        version: '1.0',
        drivers: drivers.map((d) => ({
          normalizedPhone: d.normalizedPhone,
          carrier: d.carrier,
          name: d.name,
          vehicleType: d.vehicleType,
          vehicleModel: d.vehicleModel,
          station: d.station,
          status: d.status,
          verifiedLevel: d.verifiedLevel,
          notes: d.notes,
          routes: d.routes.map((r) => ({ fromGov: r.fromGov, toGov: r.toGov })),
        })),
        fares: fares.map((f) => ({
          fromGov: f.fromGov,
          toGov: f.toGov,
          busPrice: f.busPrice,
          carPrice: f.carPrice,
          privatePrice: f.privatePrice,
          currencyType: f.currencyType,
          sourceNote: f.sourceNote,
          isInternational: f.isInternational,
        })),
      });
    }
  );

  // Admin-only JSON import with automatic normalization and deduplication
  fastify.post(
    '/api/v1/admin/import',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const parsed = importPayloadSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'صيغة ملف الاستيراد JSON غير صالحة',
        });
      }

      let importedDrivers = 0;
      let skippedInvalidPhones = 0;
      let importedFares = 0;

      await prisma.$transaction(async (tx) => {
        for (const d of parsed.data.drivers) {
          const norm = normalizeYemenPhone(d.normalizedPhone);
          if (!norm.valid || !norm.normalized || !norm.carrier) {
            skippedInvalidPhones++;
            continue;
          }

          const driver = await tx.driver.upsert({
            where: { normalizedPhone: norm.normalized },
            update: {
              name: d.name,
              carrier: norm.carrier,
              vehicleType: d.vehicleType,
              vehicleModel: d.vehicleModel ?? null,
              station: d.station ?? null,
              status: d.status,
              verifiedLevel: d.verifiedLevel,
              notes: d.notes ?? null,
              deletedAt: null,
            },
            create: {
              normalizedPhone: norm.normalized,
              carrier: norm.carrier,
              name: d.name,
              vehicleType: d.vehicleType,
              vehicleModel: d.vehicleModel ?? null,
              station: d.station ?? null,
              status: d.status,
              verifiedLevel: d.verifiedLevel,
              addedByRole: request.user.role,
              notes: d.notes ?? null,
            },
          });

          const routes = deduplicateRoutes(d.routes);
          for (const r of routes) {
            await tx.driverRoute.upsert({
              where: {
                driverId_fromGov_toGov: {
                  driverId: driver.id,
                  fromGov: r.fromGov,
                  toGov: r.toGov,
                },
              },
              update: {},
              create: { driverId: driver.id, fromGov: r.fromGov, toGov: r.toGov },
            });
          }
          importedDrivers++;
        }

        for (const f of parsed.data.fares) {
          await tx.fare.upsert({
            where: {
              fromGov_toGov_currencyType: {
                fromGov: f.fromGov,
                toGov: f.toGov,
                currencyType: f.currencyType,
              },
            },
            update: {
              busPrice: f.busPrice,
              carPrice: f.carPrice,
              privatePrice: f.privatePrice,
              sourceNote: f.sourceNote ?? null,
              isInternational: f.isInternational,
              deletedAt: null,
            },
            create: {
              ...f,
              sourceNote: f.sourceNote ?? null,
            },
          });
          importedFares++;
        }

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'DATA_IMPORT',
          entityType: 'system',
          metadata: { importedDrivers, skippedInvalidPhones, importedFares },
        });
      });

      return reply.send({
        importedDrivers,
        skippedInvalidPhones,
        importedFares,
        message: 'تم استيراد البيانات ودمجها بدون تكرار بنجاح',
      });
    }
  );
};
