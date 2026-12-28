export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || '';

export interface PublicDriver {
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

export interface PublicFare {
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

export interface SyncResponse {
  mode: 'full' | 'delta';
  serverTime: string;
  drivers: PublicDriver[];
  fares: PublicFare[];
  deletedDriverIds: string[];
  deletedFareIds: string[];
}

export interface PhoneCheckResponse {
  valid: boolean;
  status:
    | 'invalid'
    | 'available'
    | 'exists_verified'
    | 'pending_review'
    | 'blocked'
    | 'check_unavailable';
  normalized?: string;
  international?: string;
  formatted?: string;
  carrier?: string;
  message: string;
  suggestion?: 'update_suggestion';
  driver?: PublicDriver;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;

  const finalHeaders: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(headers as Record<string, string>),
  };

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    cache: 'no-store',
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    throw new ApiError(
      (json.message as string) || `حدث خطأ في الاتصال بالخادم (${res.status})`,
      res.status,
      json.error as string | undefined,
      json
    );
  }

  return json as T;
}
