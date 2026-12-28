export interface PhoneNormalizationResult {
  valid: boolean;
  normalized?: string;
  international?: string;
  formatted?: string;
  carrier?: 'يمن موبايل' | 'YOU' | 'سبأفون' | 'واي';
  carrierCode?: 'yemen_mobile' | 'you' | 'sabafon' | 'y';
  error?: string;
}

const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC_DIGITS = /[\u06F0-\u06F9]/g;
const BIDI_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

const CARRIER_MAP: Record<
  string,
  { name: 'يمن موبايل' | 'YOU' | 'سبأفون' | 'واي'; code: 'yemen_mobile' | 'you' | 'sabafon' | 'y' }
> = {
  '77': { name: 'يمن موبايل', code: 'yemen_mobile' },
  '78': { name: 'يمن موبايل', code: 'yemen_mobile' },
  '73': { name: 'YOU', code: 'you' },
  '71': { name: 'سبأفون', code: 'sabafon' },
  '70': { name: 'واي', code: 'y' },
};

/**
 * Normalizes any Yemeni mobile phone number into a strict 9-digit local format (7XXXXXXXX)
 * and identifies the carrier automatically.
 *
 * Handles:
 * - Arabic-Indic digits (٠-٩) and Persian digits (۰-۹)
 * - Spaces, dashes, dots, parentheses, and RTL/LTR directional marks
 * - Country prefixes: +967, 00967, 967 (12 digits), and optional leading 0 (including +96707...)
 * - Validates 9 digits starting with 70, 71, 73, 77, or 78
 */
export function normalizeYemenPhone(raw: string): PhoneNormalizationResult {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, error: 'الرجاء إدخال رقم هاتف يمني صحيح' };
  }

  let cleaned = raw
    .replace(BIDI_MARKS, '')
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();

  // Strip separators (spaces, dashes, underscores, dots, parentheses, slashes)
  cleaned = cleaned.replace(/[\s\-_().\/]+/g, '');

  // Strip explicit +967 or 00967 prefix
  if (cleaned.startsWith('+967')) {
    cleaned = cleaned.slice(4);
  } else if (cleaned.startsWith('00967')) {
    cleaned = cleaned.slice(5);
  }

  // Reject any leftover non-digit characters (letters, stray symbols, other country codes with +)
  if (!/^\d+$/.test(cleaned)) {
    return { valid: false, error: 'الرقم يحتوي على رموز أو أحرف غير صالحة' };
  }

  // Handle 967 prefix without + or 00 (e.g., 967771234567 or 9670771234567)
  if (cleaned.startsWith('967') && (cleaned.length === 12 || cleaned.length === 13)) {
    cleaned = cleaned.slice(3);
  }

  // Strip single leading 0 (handles 077... and +967077...)
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    cleaned = cleaned.slice(1);
  }

  // Also strip leading 0 if someone wrote 0077... unlikely, keep strict length error
  if (cleaned.length !== 9) {
    return {
      valid: false,
      error: 'يجب أن يتكون رقم الجوال اليمني من 9 أرقام (مثال: 771234567)',
    };
  }

  const prefix = cleaned.slice(0, 2);
  const carrierInfo = CARRIER_MAP[prefix];

  if (!carrierInfo) {
    return {
      valid: false,
      error: 'يجب أن يبدأ الرقم بأحد مقدمي الخدمة في اليمن: 70، 71، 73، 77، أو 78',
    };
  }

  const formatted = `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`;

  return {
    valid: true,
    normalized: cleaned,
    international: `+967${cleaned}`,
    formatted,
    carrier: carrierInfo.name,
    carrierCode: carrierInfo.code,
  };
}

export const YEMEN_GOVERNORATES = [
  'صنعاء',
  'عدن',
  'تعز',
  'إب',
  'الحديدة',
  'حضرموت - المكلا',
  'حضرموت - سيئون',
  'ذمار',
  'مأرب',
  'شبوة',
  'أبين',
  'لحج',
  'الضالع',
  'البيضاء',
  'عمران',
  'حجة',
  'صعدة',
  'المحويت',
  'ريمة',
  'المهرة - الغيضة',
  'سقطرى',
  'الجوف',
] as const;

export const INTERNATIONAL_DESTINATIONS = [
  'الرياض',
  'جدة',
  'مكة المكرمة',
  'المدينة المنورة',
  'الدمام',
  'أبها',
  'نجران',
  'مسقط',
  'صلالة',
] as const;

export const ALL_LOCATIONS = [...YEMEN_GOVERNORATES, ...INTERNATIONAL_DESTINATIONS] as const;

export const VEHICLE_TYPES = [
  'باص نقل جماعي',
  'باص هايس',
  'صالون لاندكروزر',
  'سيارة فوكسي / إنوفا',
  'سيارة صغيرة (خصوصي)',
  'مكتب / شركة نقل',
] as const;

export const CURRENCY_LABELS = {
  YER_ADEN: { label: 'ريال يمني (طبعة عدن)', short: 'ر.ي - عدن', symbol: 'ر.ي' },
  YER_SANAA: { label: 'ريال يمني (طبعة صنعاء)', short: 'ر.ي - صنعاء', symbol: 'ر.ي' },
  SAR: { label: 'ريال سعودي', short: 'ر.س', symbol: 'ر.س' },
} as const;
