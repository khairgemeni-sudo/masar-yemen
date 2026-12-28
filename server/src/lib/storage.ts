import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const ALLOWED_DOC_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const MAX_DOC_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface StoredPrivateDoc {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

function deriveKey(passphrase: string): Buffer {
  return crypto.createHash('sha256').update(passphrase, 'utf8').digest();
}

function sanitizeOriginalName(name: string): string {
  const base = path.basename(name || 'document');
  return base.replace(/[^\w.\-\u0600-\u06FF]/g, '_').slice(0, 120);
}

/**
 * Encrypts a private verification document using AES-256-GCM at rest.
 * File layout: [12-byte IV][16-byte AuthTag][Ciphertext]
 */
export async function savePrivateFile(
  storageDir: string,
  encryptionKey: string,
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<StoredPrivateDoc> {
  if (!ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
    throw new Error('نوع الملف غير مدعوم. الأنواع المسموحة: JPG, PNG, WebP, PDF');
  }
  if (buffer.length === 0 || buffer.length > MAX_DOC_FILE_BYTES) {
    throw new Error('حجم الملف يجب أن يكون بين 1 بايت و5 ميجابايت');
  }

  await fs.mkdir(storageDir, { recursive: true, mode: 0o700 });

  const fileId = crypto.randomUUID();
  const key = deriveKey(encryptionKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, authTag, encrypted]);

  const filePath = path.join(storageDir, `${fileId}.enc`);
  await fs.writeFile(filePath, payload, { mode: 0o600 });

  return {
    fileId,
    originalName: sanitizeOriginalName(originalName),
    mimeType,
    sizeBytes: buffer.length,
    uploadedAt: new Date().toISOString(),
  };
}

export async function readPrivateFile(
  storageDir: string,
  encryptionKey: string,
  fileId: string
): Promise<Buffer> {
  if (!UUID_REGEX.test(fileId)) {
    const err = new Error('معرف الملف غير صالح');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const filePath = path.join(storageDir, `${fileId}.enc`);
  const payload = await fs.readFile(filePath);
  if (payload.length < 29) {
    throw new Error('الملف المشفّر تالف');
  }

  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const key = deriveKey(encryptionKey);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}
