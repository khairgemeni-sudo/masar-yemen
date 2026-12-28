import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { normalizeYemenPhone } from '../utils/phone.js';
import { writeAuditLog } from '../lib/audit.js';

const loginSchema = z.object({
  phone: z.string().min(1, 'رقم الهاتف مطلوب'),
  password: z.string().min(1, 'كلمة المرور مطلوبة'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'الاسم يجب أن لا يقل عن حرفين').max(100),
  phone: z.string().min(1, 'رقم الهاتف مطلوب'),
  password: z.string().min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف').max(128),
});

export const authRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.post(
    '/api/v1/auth/login',
    {
      config: {
        rateLimit: {
          max: 15,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات الدخول غير صالحة',
        });
      }

      const norm = normalizeYemenPhone(parsed.data.phone);
      if (!norm.valid || !norm.normalized) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const user = await prisma.user.findUnique({
        where: { phone: norm.normalized },
      });

      if (!user) {
        return reply.code(401).send({
          error: 'INVALID_CREDENTIALS',
          message: 'رقم الهاتف أو كلمة المرور غير صحيحة',
        });
      }

      const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!ok) {
        return reply.code(401).send({
          error: 'INVALID_CREDENTIALS',
          message: 'رقم الهاتف أو كلمة المرور غير صحيحة',
        });
      }

      const token = fastify.jwt.sign({
        sub: user.id,
        role: user.role,
        name: user.name,
        phone: user.phone,
      });

      await writeAuditLog(prisma, {
        actorId: user.id,
        actorRole: user.role,
        action: 'USER_LOGIN',
        entityType: 'user',
        entityId: user.id,
      });

      return reply.send({
        token,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
        },
      });
    }
  );

  fastify.post(
    '/api/v1/auth/register',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'بيانات التسجيل غير صالحة',
        });
      }

      const norm = normalizeYemenPhone(parsed.data.phone);
      if (!norm.valid || !norm.normalized) {
        return reply.code(400).send({
          error: 'INVALID_PHONE',
          message: norm.error || 'رقم الهاتف غير صالح',
        });
      }

      const existing = await prisma.user.findUnique({
        where: { phone: norm.normalized },
      });
      if (existing) {
        return reply.code(409).send({
          error: 'PHONE_ALREADY_REGISTERED',
          message: 'هذا الرقم مسجل مسبقاً',
        });
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 10);
      // Always force customer role on public registration
      const user = await prisma.user.create({
        data: {
          name: parsed.data.name,
          phone: norm.normalized,
          role: 'customer',
          passwordHash,
        },
      });

      const token = fastify.jwt.sign({
        sub: user.id,
        role: user.role,
        name: user.name,
        phone: user.phone,
      });

      return reply.code(201).send({
        token,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
        },
      });
    }
  );

  fastify.get(
    '/api/v1/auth/me',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const user = await prisma.user.findUnique({
        where: { id: request.user.sub },
        select: { id: true, name: true, phone: true, role: true, createdAt: true },
      });

      if (!user) {
        return reply.code(401).send({
          error: 'UNAUTHORIZED',
          message: 'الحساب غير موجود',
        });
      }

      return reply.send({ user });
    }
  );
};
