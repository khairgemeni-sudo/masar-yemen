import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient, Prisma } from '@prisma/client';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';
import { deduplicateRoutes } from '../utils/serializers.js';
import {
  savePrivateFile,
  ALLOWED_DOC_MIME_TYPES,
  type StoredPrivateDoc,
} from '../lib/storage.js';

const routeSchema = z.object({
  fromGov: z.string().trim().min(1).max(80),
  toGov: z.string().trim().min(1).max(80),
});

const submissionBodySchema = z.object({
  requestType: z
    .enum(['customer_add', 'driver_verify', 'update_suggestion'])
    .default('customer_add'),
  phone: z.string().min(1, 'رقم الهاتف مطلوب'),
  name: z.string().trim().min(2, 'الاسم مطلوب').max(120),
  vehicleType: z.string().trim().min(2, 'نوع المركبة مطلوب').max(80),
  vehicleModel: z.string().trim().max(120).optional().nullable(),
  plateNumber: z.string().trim().max(60).optional().nullable(),
  station: z.string().trim().max(160).optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
  routes: z.array(routeSchema).min(1, 'يجب تحديد خط سير واحد على الأقل').max(20),
  requestedLevel: z.number().int().min(1).max(3).optional(),
  submitterName: z.string().trim().max(120).optional().nullable(),
  submitterPhone: z.string().trim().max(40).optional().nullable(),
  guarantor: z.string().trim().max(200).optional().nullable(),
  pledgeAccepted: z.boolean().optional(),
});

interface SubmissionRouteOptions {
  prisma: PrismaClient;
  storageDir: string;
  storageEncryptionKey: string;
}

export const submissionRoutes: FastifyPluginAsync<SubmissionRouteOptions> = async (
  fastify,
  { prisma, storageDir, storageEncryptionKey }
) => {
  fastify.post(
    '/api/v1/submissions',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      let rawPayload: Record<string, unknown> = {};
      const uploadedDocs: StoredPrivateDoc[] = [];

      if (request.isMultipart()) {
        const parts = request.parts();
        for await (const part of parts) {
          if (part.type === 'file') {
            if (uploadedDocs.length >= 3) {
              return reply.code(400).send({
                error: 'TOO_MANY_FILES',
                message: 'الحد الأقصى للمرفقات هو 3 ملفات فقط',
              });
            }
            if (!ALLOWED_DOC_MIME_TYPES.has(part.mimetype)) {
              return reply.code(400).send({
                error: 'INVALID_FILE_TYPE',
                message: 'نوع المرفق غير مدعوم. المسموح: JPG, PNG, WebP, PDF',
              });
            }
            const buffer = await part.toBuffer();
            const stored = await savePrivateFile(
              storageDir,
              storageEncryptionKey,
              buffer,
              part.filename,
              part.mimetype
            );
            uploadedDocs.push(stored);
          } else {
            const fieldName = part.fieldname;
            const fieldVal = typeof part.value === 'string' ? part.value : String(part.value);
            if (fieldName === 'routes') {
              try {
                rawPayload.routes = JSON.parse(fieldVal);
              } catch {
                rawPayload.routes = [];
              }
            } else if (fieldName === 'requestedLevel') {
              rawPayload.requestedLevel = Number(fieldVal);
            } else if (fieldName === 'pledgeAccepted') {
              rawPayload.pledgeAccepted = fieldVal === 'true' || fieldVal === '1';
            } else {
              rawPayload[fieldName] = fieldVal;
            }
          }
        }
      } else if (request.body && typeof request.body === 'object') {
        rawPayload = request.body as Record<string, unknown>;
      }

      const parsed = submissionBodySchema.safeParse(rawPayload);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات الطلب غير مكتملة',
        });
      }

      const data = parsed.data;

      if (data.requestType === 'driver_verify' && data.pledgeAccepted !== true) {
        return reply.code(400).send({
          error: 'PLEDGE_REQUIRED',
          message: 'يجب الموافقة على تعهد صحة البيانات والالتزام بالتسعيرة لإرسال طلب التوثيق',
        });
      }

      const norm = normalizeYemenPhone(data.phone);
      if (!norm.valid || !norm.normalized || !norm.carrier) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const dedupRoutes = deduplicateRoutes(data.routes);
      if (dedupRoutes.length === 0) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: 'يجب تحديد خط سير واحد على الأقل',
        });
      }

      let normalizedSubmitterPhone: string | null = null;
      if (data.submitterPhone?.trim()) {
        const subNorm = normalizeYemenPhone(data.submitterPhone);
        normalizedSubmitterPhone = subNorm.valid && subNorm.normalized
          ? subNorm.normalized
          : data.submitterPhone.trim();
      }

      const [existingDriver, existingPending] = await Promise.all([
        prisma.driver.findUnique({ where: { normalizedPhone: norm.normalized } }),
        prisma.pendingSubmission.findFirst({
          where: {
            normalizedPhone: norm.normalized,
            status: 'pending',
            requestType: { in: ['customer_add', 'driver_verify'] },
          },
        }),
      ]);

      if (existingDriver?.status === 'suspended') {
        return reply.code(409).send({
          error: 'PHONE_BLOCKED',
          message: 'هذا الرقم محظور في الدليل ولا يمكن إرساله.',
        });
      }

      if (data.requestType === 'update_suggestion') {
        if (!existingDriver || existingDriver.deletedAt !== null) {
          return reply.code(404).send({
            error: 'DRIVER_NOT_FOUND',
            message: 'لا يوجد سائق منشور بهذا الرقم لاقتراح تحديث عليه. يمكنك إضافته كرقم جديد.',
          });
        }
      } else {
        if (existingDriver && existingDriver.deletedAt === null) {
          return reply.code(409).send({
            error: 'DUPLICATE_DRIVER',
            message:
              'هذا الرقم موجود وموثق مسبقاً في الدليل. يمكنك إرسال اقتراح تحديث أو إضافة خط جديد بدلاً من تكراره.',
            suggestion: 'update_suggestion',
            existingDriverId: existingDriver.id,
          });
        }
        if (existingPending) {
          return reply.code(409).send({
            error: 'DUPLICATE_PENDING',
            message: 'يوجد طلب قيد المراجعة لهذا الرقم مسبقاً.',
          });
        }
      }

      const payloadJson: Prisma.InputJsonValue = {
        name: data.name,
        carrier: norm.carrier,
        vehicleType: data.vehicleType,
        vehicleModel: data.vehicleModel ?? null,
        plateNumber: data.plateNumber ?? null,
        station: data.station ?? null,
        notes: data.notes ?? null,
        routes: dedupRoutes,
        requestedLevel:
          data.requestType === 'driver_verify' ? data.requestedLevel || 2 : 1,
        pledgeAccepted: data.pledgeAccepted ?? false,
      };

      const submission = await prisma.pendingSubmission.create({
        data: {
          normalizedPhone: norm.normalized,
          requestType: data.requestType,
          payloadJson,
          submitterName: data.submitterName ?? null,
          submitterPhone: normalizedSubmitterPhone,
          guarantor: data.guarantor ?? null,
          docUrlsPrivate:
            uploadedDocs.length > 0
              ? (uploadedDocs as unknown as Prisma.InputJsonValue)
              : undefined,
          status: 'pending',
        },
      });

      // Safe receipt only — never leak private submitter/guarantor/doc metadata
      return reply.code(201).send({
        submission: {
          id: submission.id,
          status: submission.status,
          requestType: submission.requestType,
          normalizedPhone: submission.normalizedPhone,
          carrier: norm.carrier,
          createdAt: submission.createdAt.toISOString(),
        },
        message:
          data.requestType === 'driver_verify'
            ? 'تم استلام طلب التوثيق ومرفقاته المشفّرة بنجاح، وسيتم مراجعته من الإدارة.'
            : data.requestType === 'update_suggestion'
              ? 'تم إرسال اقتراح التحديث بنجاح إلى قائمة المراجعة.'
              : 'تم إرسال الرقم إلى قائمة المراجعة بنجاح، وسيُنشر بعد التحقق منه.',
      });
    }
  );
};
