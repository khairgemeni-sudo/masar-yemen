import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { serializePublicDriver, serializePublicFare } from '../utils/serializers.js';

export const syncRoutes: FastifyPluginAsync<{ prisma: PrismaClient }> = async (
  fastify,
  { prisma }
) => {
  fastify.get<{ Querystring: { since?: string } }>('/api/v1/sync', async (request, reply) => {
    const serverTime = new Date().toISOString();
    const rawSince = request.query.since?.trim();

    if (!rawSince) {
      const [drivers, fares] = await Promise.all([
        prisma.driver.findMany({
          where: {
            deletedAt: null,
            status: { in: ['admin_verified', 'reviewed_verified'] },
          },
          include: { routes: true },
          orderBy: [{ status: 'asc' }, { verifiedLevel: 'desc' }, { updatedAt: 'desc' }],
        }),
        prisma.fare.findMany({
          where: { deletedAt: null },
          orderBy: [{ isInternational: 'asc' }, { fromGov: 'asc' }, { toGov: 'asc' }],
        }),
      ]);

      return reply.send({
        mode: 'full',
        serverTime,
        drivers: drivers.map(serializePublicDriver),
        fares: fares.map(serializePublicFare),
        deletedDriverIds: [],
        deletedFareIds: [],
      });
    }

    const sinceDate = new Date(rawSince);
    if (Number.isNaN(sinceDate.getTime())) {
      return reply.code(400).send({
        error: 'INVALID_SINCE',
        message: 'صيغة تاريخ المزامنة since غير صالحة (المطلوب ISO 8601)',
      });
    }

    const [updatedDrivers, removedDrivers, updatedFares, removedFares] = await Promise.all([
      prisma.driver.findMany({
        where: {
          deletedAt: null,
          status: { in: ['admin_verified', 'reviewed_verified'] },
          updatedAt: { gt: sinceDate },
        },
        include: { routes: true },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.driver.findMany({
        where: {
          OR: [
            { deletedAt: { gt: sinceDate } },
            { status: 'suspended', updatedAt: { gt: sinceDate } },
          ],
        },
        select: { id: true },
      }),
      prisma.fare.findMany({
        where: {
          deletedAt: null,
          updatedAt: { gt: sinceDate },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.fare.findMany({
        where: {
          deletedAt: { gt: sinceDate },
        },
        select: { id: true },
      }),
    ]);

    return reply.send({
      mode: 'delta',
      serverTime,
      drivers: updatedDrivers.map(serializePublicDriver),
      fares: updatedFares.map(serializePublicFare),
      deletedDriverIds: removedDrivers.map((d) => d.id),
      deletedFareIds: removedFares.map((f) => f.id),
    });
  });
};
