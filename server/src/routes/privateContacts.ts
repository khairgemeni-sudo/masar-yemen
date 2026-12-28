import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';
import { sanitizeOptionalText, sanitizeText } from '../utils/security.js';
import { writeAuditLog } from '../lib/audit.js';

const privateContactSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(120),
  phone: z.string().min(1, 'رقم الهاتف مطلوب'),
  roleTitle: z.string().trim().min(2, 'الصفة / الرتبة مطلوبة').max(80),
  governorate: z.string().trim().min(2, 'المحافظة مطلوبة').max(80),
  station: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

/**
 * Strictly Admin-only confidential contacts directory.
 * Regular users and even moderators CANNOT view, add, or discover these records.
 */
export const privateContactRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.get(
    '/api/v1/admin/private-contacts',
    { preHandler: [fastify.requireAdmin] },
    async (_request, reply) => {
      const contacts = await prisma.privateContact.findMany({
        orderBy: { createdAt: 'desc' },
      });
      return reply.send({ contacts });
    }
  );

  fastify.post(
    '/api/v1/admin/private-contacts',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const parsed = privateContactSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات جهة الاتصال الخاصة غير مكتملة',
        });
      }

      const norm = normalizeYemenPhone(parsed.data.phone);
      if (!norm.valid || !norm.normalized || !norm.carrier) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const existing = await prisma.privateContact.findUnique({
        where: { normalizedPhone: norm.normalized },
      });
      if (existing) {
        return reply.code(409).send({
          error: 'DUPLICATE_PRIVATE_CONTACT',
          message: 'هذا الرقم مسجل مسبقاً في دليل الإدارة الخاص',
        });
      }

      const created = await prisma.$transaction(async (tx) => {
        const contact = await tx.privateContact.create({
          data: {
            name: sanitizeText(parsed.data.name, 120),
            normalizedPhone: norm.normalized!,
            carrier: norm.carrier!,
            roleTitle: sanitizeText(parsed.data.roleTitle, 80),
            governorate: sanitizeText(parsed.data.governorate, 80),
            station: sanitizeOptionalText(parsed.data.station, 120),
            notes: sanitizeOptionalText(parsed.data.notes, 1000),
            addedById: request.user.sub,
          },
        });

        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'PRIVATE_CONTACT_CREATE',
          entityType: 'private_contact',
          entityId: contact.id,
          metadata: { governorate: contact.governorate, roleTitle: contact.roleTitle },
        });

        return contact;
      });

      return reply.code(201).send({
        contact: created,
        message: 'تمت إضافة الشخص بنجاح إلى دليل الإدارة الخاص (سري).',
      });
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    '/api/v1/admin/private-contacts/:id',
    { preHandler: [fastify.requireAdmin] },
    async (request, reply) => {
      const existing = await prisma.privateContact.findUnique({
        where: { id: request.params.id },
      });
      if (!existing) {
        return reply.code(404).send({ error: 'NOT_FOUND', message: 'السجل غير موجود' });
      }

      await prisma.$transaction(async (tx) => {
        await tx.privateContact.delete({ where: { id: existing.id } });
        await writeAuditLog(tx, {
          actorId: request.user.sub,
          actorRole: request.user.role,
          action: 'PRIVATE_CONTACT_DELETE',
          entityType: 'private_contact',
          entityId: existing.id,
        });
      });

      return reply.send({ deleted: true, id: existing.id });
    }
  );
};
