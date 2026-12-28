import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient, ReviewStatus } from '@prisma/client';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';
import { writeAuditLog } from '../lib/audit.js';

const createReviewSchema = z.object({
  reviewerName: z.string().trim().min(2, 'الرجاء كتابة اسمك').max(100),
  reviewerPhone: z.string().min(1, 'رقم هاتفك مطلوب للتحقق من مصداقية التقييم'),
  rating: z.number().int().min(1, 'التقييم بين 1 و 5').max(5, 'التقييم بين 1 و 5'),
  comment: z
    .string()
    .trim()
    .min(10, 'يرجى كتابة تعليق واضح لا يقل عن 10 أحرف لتوضيح تجربتك')
    .max(1000),
  tripDate: z.string().trim().min(4, 'تاريخ الرحلة مطلوب للتحقق').max(40),
  tripRoute: z.string().trim().min(3, 'خط السير مطلوب للتحقق').max(120),
  bookingProof: z
    .string()
    .trim()
    .min(5, 'يرجى ذكر تفصيل تحقق من الرحلة (وقت الانطلاق، الفرزة، أو علامة مميزة)')
    .max(300),
});

const reviewDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  rejectionReason: z.string().trim().max(300).optional().nullable(),
});

export const reviewRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  // Public: list approved verified reviews for a driver (reviewerPhone is NEVER exposed)
  fastify.get<{ Params: { id: string } }>('/api/v1/drivers/:id/reviews', async (request, reply) => {
    const reviews = await prisma.driverReview.findMany({
      where: {
        driverId: request.params.id,
        status: 'approved',
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return reply.send({
      reviews: reviews.map((r) => ({
        id: r.id,
        reviewerName: r.reviewerName,
        rating: r.rating,
        comment: r.comment,
        tripDate: r.tripDate,
        tripRoute: r.tripRoute,
        createdAt: r.createdAt.toISOString(),
        verifiedTrip: true,
      })),
    });
  });

  // Public (rate-limited): submit a verified driver review with strict anti-abuse criteria
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/drivers/:id/reviews',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = createReviewSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات التقييم غير مكتملة',
        });
      }

      const norm = normalizeYemenPhone(parsed.data.reviewerPhone);
      if (!norm.valid || !norm.normalized) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح للتحقق',
        });
      }

      const driver = await prisma.driver.findUnique({
        where: { id: request.params.id },
        select: { id: true, normalizedPhone: true, deletedAt: true, status: true },
      });

      if (!driver || driver.deletedAt !== null || driver.status === 'suspended') {
        return reply.code(404).send({
          error: 'DRIVER_NOT_FOUND',
          message: 'السائق غير موجود في الدليل',
        });
      }

      // Criterion 1: Prevent self-review (driver cannot rate themselves)
      if (norm.normalized === driver.normalizedPhone) {
        return reply.code(403).send({
          error: 'SELF_REVIEW_FORBIDDEN',
          message: 'لا يُسمح للسائق بتقييم نفسه لضمان نزاهة التقييمات.',
        });
      }

      // Criterion 2: Prevent duplicate/spam reviews from the same phone within 30 days
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const recentReview = await prisma.driverReview.findFirst({
        where: {
          driverId: driver.id,
          reviewerPhone: norm.normalized,
          createdAt: { gte: thirtyDaysAgo },
        },
      });

      if (recentReview) {
        return reply.code(409).send({
          error: 'DUPLICATE_REVIEW',
          message: 'لقد قمت بتقييم هذا السائق خلال آخر 30 يوماً بالفعل.',
        });
      }

      // Criterion 3: All reviews enter pending verification so Admin checks trip details
      const created = await prisma.driverReview.create({
        data: {
          driverId: driver.id,
          reviewerName: parsed.data.reviewerName,
          reviewerPhone: norm.normalized,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          tripDate: parsed.data.tripDate,
          tripRoute: parsed.data.tripRoute,
          bookingProof: parsed.data.bookingProof,
          status: 'pending',
        },
      });

      return reply.code(201).send({
        review: {
          id: created.id,
          status: created.status,
          createdAt: created.createdAt.toISOString(),
        },
        message:
          'تم استلام تقييمك وتفاصيل التحقق بنجاح. سيُنشر التقييم ويُحتسب في معدل السائق بعد مراجعة الإدارة لمنع التقييمات الوهمية أو الكيدية.',
      });
    }
  );

  // Admin/Staff: list all reviews for verification
  fastify.get<{ Querystring: { status?: string } }>(
    '/api/v1/admin/reviews',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const { status } = request.query;
      const reviews = await prisma.driverReview.findMany({
        where:
          status && ['pending', 'approved', 'rejected'].includes(status)
            ? { status: status as ReviewStatus }
            : undefined,
        include: {
          driver: {
            select: { id: true, name: true, normalizedPhone: true, ratingAvg: true, ratingCount: true },
          },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      });

      return reply.send({ reviews });
    }
  );

  // Admin/Staff: approve or reject review and recalculate driver rating atomically
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/admin/reviews/:id/decision',
    { preHandler: [fastify.requireStaff] },
    async (request, reply) => {
      const parsed = reviewDecisionSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: 'قرار مراجعة التقييم غير صالح',
        });
      }

      const existing = await prisma.driverReview.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({ error: 'NOT_FOUND', message: 'التقييم غير موجود' });
      }

      const nextStatus: ReviewStatus = parsed.data.decision === 'approve' ? 'approved' : 'rejected';

      const updated = await prisma.$transaction(async (tx) => {
        const review = await tx.driverReview.update({
          where: { id: existing.id },
          data: {
            status: nextStatus,
            rejectionReason:
              nextStatus === 'rejected' ? parsed.data.rejectionReason?.trim() || 'لم يجتز التحقق' : null,
          },
        });

        // Recalculate driver's verified ratingAvg & ratingCount from all approved reviews
        const agg = await tx.driverReview.aggregate({
          where: { driverId: existing.driverId, status: 'approved' },
          _avg: { rating: true },
          _count: { rating: true },
        });

        if (agg._count.rating > 0) {
          await tx.driver.update({
            where: { id: existing.driverId },
            data: {
              ratingAvg: Number((agg._avg.rating || 0).toFixed(2)),
              ratingCount: agg._count.rating,
            },
          });
        }

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: nextStatus === 'approved' ? 'REVIEW_APPROVE' : 'REVIEW_REJECT',
          entityType: 'driver_review',
          entityId: review.id,
          metadata: { driverId: existing.driverId, rating: existing.rating },
        });

        return review;
      });

      return reply.send({
        review: updated,
        message:
          nextStatus === 'approved'
            ? 'تم اعتماد التقييم وتحديث معدل السائق.'
            : 'تم رفض التقييم وإخفاؤه عن الدليل.',
      });
    }
  );
};
