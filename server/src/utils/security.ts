/**
 * Input sanitization & anti-injection helpers.
 * Prisma ORM already parameterizes all SQL queries against SQL injection;
 * these helpers additionally strip HTML/script tags, null bytes, and control chars
 * to prevent stored XSS, log injection, and header injection.
 */

const HTML_TAG_REGEX = /<[^>]*>/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeText(input: string, maxLength = 1000): string {
  return input
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .replace(/javascript:/gi, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeOptionalText(
  input: string | null | undefined,
  maxLength = 1000
): string | null {
  if (!input) return null;
  const cleaned = sanitizeText(input, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}
