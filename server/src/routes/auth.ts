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

  // Direct Google Sign-In for regular users (always forces role: 'customer')
  fastify.post(
    '/api/v1/auth/google',
    {
      config: {
        rateLimit: {
          max: 15,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const body = (request.body || {}) as {
        idToken?: string;
        email?: string;
        name?: string;
      };

      let googleEmail = '';
      let googleName = 'مستخدم جوجل';

      if (process.env.GOOGLE_CLIENT_ID && body.idToken) {
        try {
          const verifyRes = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.idToken)}`
          );
          if (!verifyRes.ok) {
            return reply.code(401).send({
              error: 'INVALID_GOOGLE_TOKEN',
              message: 'تعذر التحقق من جلسة جوجل، يرجى المحاولة مرة أخرى.',
            });
          }
          const info = (await verifyRes.json()) as {
            aud?: string;
            email?: string;
            name?: string;
          };
          if (info.aud !== process.env.GOOGLE_CLIENT_ID || !info.email) {
            return reply.code(401).send({
              error: 'INVALID_GOOGLE_AUDIENCE',
              message: 'رمز جوجل غير مطابق للتطبيق.',
            });
          }
          googleEmail = info.email.toLowerCase();
          googleName = info.name || info.email.split('@')[0];
        } catch {
          return reply.code(502).send({
            error: 'GOOGLE_VERIFY_FAILED',
            message: 'تعذر الاتصال بخدمة التحقق من جوجل حالياً.',
          });
        }
      } else {
        // Local/demo mode when GOOGLE_CLIENT_ID is not yet configured in .env
        const safeEmail = (body.email || 'guest.user@gmail.com')
          .toLowerCase()
          .replace(/[^a-z0-9@._-]/g, '')
          .slice(0, 120);
        googleEmail = safeEmail || 'guest.user@gmail.com';
        googleName = (body.name || 'مستخدم جوجل').replace(/<[^>]*>/g, '').trim().slice(0, 80) || 'مستخدم جوجل';
      }

      const accountKey = `google:${googleEmail}`;
      let user = await prisma.user.findUnique({ where: { phone: accountKey } });

      if (!user) {
        const randomHash = await bcrypt.hash(`google_${Date.now()}_${Math.random()}`, 10);
        user = await prisma.user.create({
          data: {
            name: googleName,
            phone: accountKey,
            role: 'customer', // Strictly customer — requires profile verification for Guide/Station Rep
            passwordHash: randomHash,
          },
        });
      }

      const token = fastify.jwt.sign({
        sub: user.id,
        role: user.role,
        name: user.name,
        phone: user.phone,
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
};
