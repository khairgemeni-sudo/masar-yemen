import type { Driver, DriverRoute, Fare } from '@prisma/client';

export interface PublicDriverDTO {
  id: string;
  normalizedPhone: string;
  carrier: string;
  name: string;
  vehicleType: string;
  vehicleModel: string | null;
  station: string | null;
  status: 'admin_verified' | 'reviewed_verified';
  verifiedLevel: number;
  notes: string | null;
  ratingAvg: number;
  ratingCount: number;
  updatedAt: string;
  routes: Array<{ fromGov: string; toGov: string }>;
}

export interface PublicFareDTO {
  id: string;
  fromGov: string;
  toGov: string;
  busPrice: number;
  carPrice: number;
  privatePrice: number;
  currencyType: 'YER_ADEN' | 'YER_SANAA' | 'SAR';
  sourceNote: string | null;
  isInternational: boolean;
  updatedAt: string;
}

/**
 * Strict whitelist serializer for public driver responses.
 * Never exposes submitter data, guarantor info, private docs, reporter info, or internal roles.
 */
export function serializePublicDriver(
  driver: Driver & { routes: DriverRoute[] }
): PublicDriverDTO {
  return {
    id: driver.id,
    normalizedPhone: driver.normalizedPhone,
    carrier: driver.carrier,
    name: driver.name,
    vehicleType: driver.vehicleType,
    vehicleModel: driver.vehicleModel,
    station: driver.station,
    status: driver.status === 'admin_verified' ? 'admin_verified' : 'reviewed_verified',
    verifiedLevel: driver.verifiedLevel,
    notes: driver.notes,
    ratingAvg: driver.ratingAvg,
    ratingCount: driver.ratingCount,
    updatedAt: driver.updatedAt.toISOString(),
    routes: driver.routes.map((r) => ({ fromGov: r.fromGov, toGov: r.toGov })),
  };
}

export function serializePublicFare(fare: Fare): PublicFareDTO {
  return {
    id: fare.id,
    fromGov: fare.fromGov,
    toGov: fare.toGov,
    busPrice: fare.busPrice,
    carPrice: fare.carPrice,
    privatePrice: fare.privatePrice,
    currencyType: fare.currencyType,
    sourceNote: fare.sourceNote,
    isInternational: fare.isInternational,
    updatedAt: fare.updatedAt.toISOString(),
  };
}

export function deduplicateRoutes(
  routes: Array<{ fromGov: string; toGov: string }>
): Array<{ fromGov: string; toGov: string }> {
  const seen = new Set<string>();
  const result: Array<{ fromGov: string; toGov: string }> = [];
  for (const r of routes) {
    const fromGov = r.fromGov.trim();
    const toGov = r.toGov.trim();
    if (!fromGov || !toGov) continue;
    const key = `${fromGov}>>>${toGov}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ fromGov, toGov });
    }
  }
  return result;
}
