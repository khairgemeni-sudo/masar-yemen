export interface PhoneNormalizationResult {
  valid: boolean;
  normalized?: string;
  international?: string;
  formatted?: string;
  carrier?: 'يمن موبايل' | 'YOU' | 'سبأفون' | 'واي';
  error?: string;
}

const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC_DIGITS = /[\u06F0-\u06F9]/g;
const BIDI_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

const CARRIER_MAP: Record<string, 'يمن موبايل' | 'YOU' | 'سبأفون' | 'واي'> = {
  '77': 'يمن موبايل',
  '78': 'يمن موبايل',
  '73': 'YOU',
  '71': 'سبأفون',
  '70': 'واي',
};

export function normalizeYemenPhone(raw: string): PhoneNormalizationResult {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, error: 'أدخل رقم الهاتف اليمني (9 أرقام)' };
  }

  let cleaned = raw
    .replace(BIDI_MARKS, '')
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();

  cleaned = cleaned.replace(/[\s\-_().\/]+/g, '');

  if (cleaned.startsWith('+967')) {
    cleaned = cleaned.slice(4);
  } else if (cleaned.startsWith('00967')) {
    cleaned = cleaned.slice(5);
  }

  if (!/^\d+$/.test(cleaned)) {
    return { valid: false, error: 'الرقم يحتوي على رموز أو أحرف غير صالحة' };
  }

  if (cleaned.startsWith('967') && (cleaned.length === 12 || cleaned.length === 13)) {
    cleaned = cleaned.slice(3);
  }

  if (cleaned.startsWith('0') && cleaned.length === 10) {
    cleaned = cleaned.slice(1);
  }

  if (cleaned.length !== 9) {
    return { valid: false, error: 'يجب أن يتكون الرقم من 9 أرقام (مثال: 771234567)' };
  }

  const carrier = CARRIER_MAP[cleaned.slice(0, 2)];
  if (!carrier) {
    return { valid: false, error: 'يجب أن يبدأ الرقم بـ 70 أو 71 أو 73 أو 77 أو 78' };
  }

  return {
    valid: true,
    normalized: cleaned,
    international: `+967${cleaned}`,
    formatted: `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`,
    carrier,
  };
}
