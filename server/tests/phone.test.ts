import { describe, it, expect } from 'vitest';
import { normalizeYemenPhone } from '../src/utils/phone.js';

describe('normalizeYemenPhone', () => {
  it('accepts standard 9-digit Yemeni numbers and identifies all carriers', () => {
    expect(normalizeYemenPhone('771234567')).toMatchObject({
      valid: true,
      normalized: '771234567',
      international: '+967771234567',
      formatted: '771 234 567',
      carrier: 'يمن موبايل',
      carrierCode: 'yemen_mobile',
    });

    expect(normalizeYemenPhone('781234567')).toMatchObject({
      valid: true,
      normalized: '781234567',
      carrier: 'يمن موبايل',
    });

    expect(normalizeYemenPhone('731234567')).toMatchObject({
      valid: true,
      normalized: '731234567',
      carrier: 'YOU',
      carrierCode: 'you',
    });

    expect(normalizeYemenPhone('711234567')).toMatchObject({
      valid: true,
      normalized: '711234567',
      carrier: 'سبأفون',
      carrierCode: 'sabafon',
    });

    expect(normalizeYemenPhone('701234567')).toMatchObject({
      valid: true,
      normalized: '701234567',
      carrier: 'واي',
      carrierCode: 'y',
    });
  });

  it('converts Arabic-Indic digits (٠-٩) and Persian digits (۰-۹)', () => {
    expect(normalizeYemenPhone('٧٧١٢٣٤٥٦٧')).toMatchObject({
      valid: true,
      normalized: '771234567',
      carrier: 'يمن موبايل',
    });

    expect(normalizeYemenPhone('+٩٦٧ ٧٣١-٢٣٤-٥٦٧')).toMatchObject({
      valid: true,
      normalized: '731234567',
      carrier: 'YOU',
    });

    expect(normalizeYemenPhone('۰۰۹۶۷ ۰۷۱۲۳۴۵۶۷۸')).toMatchObject({
      valid: true,
      normalized: '712345678',
      carrier: 'سبأفون',
    });
  });

  it('strips +967, 00967, 967, leading 0, +9670, punctuation, and bidi marks', () => {
    const expected = '771234567';
    const variants = [
      '+967771234567',
      '+967 771 234 567',
      '+967-771-234-567',
      '+967 (077) 123-4567',
      '00967771234567',
      '00967 0771234567',
      '967771234567',
      '9670771234567',
      '0771234567',
      '\u200E+967\u200F 771.234.567',
    ];

    for (const v of variants) {
      const result = normalizeYemenPhone(v);
      expect(result.valid, `variant "${v}" should be valid`).toBe(true);
      expect(result.normalized, `variant "${v}"`).toBe(expected);
      expect(result.carrier).toBe('يمن موبايل');
    }
  });

  it('rejects invalid prefixes, lengths, and non-numeric garbage', () => {
    const invalidInputs = [
      '',
      '   ',
      '751234567', // invalid prefix 75
      '791234567', // invalid prefix 79
      '01234567',  // landline
      '77123456',  // 8 digits
      '7712345678', // 10 digits without leading 0
      '+966501234567', // Saudi number
      '77abc4567', // letters
    ];

    for (const bad of invalidInputs) {
      expect(normalizeYemenPhone(bad).valid, `input "${bad}" should fail`).toBe(false);
    }
  });
});
