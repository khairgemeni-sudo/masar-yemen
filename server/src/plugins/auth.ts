import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import type { UserRole } from '@prisma/client';

export interface AuthUserPayload {
  sub: string;
  role: UserRole;
  name: string;
  phone: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthUserPayload;
    user: AuthUserPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireStaff: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

interface AuthPluginOptions {
  secret: string;
}

const authPluginImpl: FastifyPluginAsync<AuthPluginOptions> = async (fastify, opts) => {
  await fastify.register(jwt, {
    secret: opts.secret,
    sign: { expiresIn: '7d' },
  });

  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({
        error: 'UNAUTHORIZED',
        message: 'الرجاء تسجيل الدخول للوصول إلى هذه الخدمة',
      });
    }
  });

  fastify.decorate('requireAdmin', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({
        error: 'UNAUTHORIZED',
        message: 'الرجاء تسجيل الدخول بصلاحية الإدارة',
      });
    }
    if (request.user.role !== 'admin') {
      return reply.code(403).send({
        error: 'FORBIDDEN',
        message: 'هذا الإجراء مخصص لحساب الإدارة فقط',
      });
    }
  });

  fastify.decorate('requireStaff', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({
        error: 'UNAUTHORIZED',
        message: 'الرجاء تسجيل الدخول بصلاحية الإدارة أو المشرف',
      });
    }
    if (request.user.role !== 'admin' && request.user.role !== 'moderator') {
      return reply.code(403).send({
        error: 'FORBIDDEN',
        message: 'ليس لديك صلاحية للوصول إلى لوحة المراجعة',
      });
    }
  });
};

export const authPlugin = fp(authPluginImpl, { name: 'masar-auth' });
