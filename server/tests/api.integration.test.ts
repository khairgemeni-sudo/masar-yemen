import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { buildApp } from '../src/app.js';

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://masar:masar_dev_pass@localhost:5432/masar_yemen_test?schema=public';

const TEST_STORAGE_KEY = 'unit-test-encryption-key-masar-yemen-2026-secure';

let prisma: PrismaClient;
let app: FastifyInstance;
let tempStorageDir: string;
let adminToken: string;
let modToken: string;
let customerToken: string;

function buildMultipart(
  fields: Record<string, string>,
  file?: { fieldName: string; fileName: string; contentType: string; content: Buffer }
): { payload: Buffer; boundary: string } {
  const boundary = `----MasarTestBoundary${Date.now()}`;
  const chunks: Buffer[] = [];

  for (const [key, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
      )
    );
  }

  if (file) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.fileName}"\r\nContent-Type: ${file.contentType}\r\n\r\n`
      )
    );
    chunks.push(file.content);
    chunks.push(Buffer.from('\r\n'));
  }

  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { payload: Buffer.concat(chunks), boundary };
}

beforeAll(async () => {
  // Ensure test database schema is up to date using prisma migrate deploy
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    stdio: 'pipe',
  });

  tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'masar-test-docs-'));

  prisma = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });
  await prisma.$connect();

  // Clean slate for deterministic tests
  await prisma.auditLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.pendingSubmission.deleteMany();
  await prisma.driverRoute.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.fare.deleteMany();
  await prisma.user.deleteMany();

  const [adminHash, modHash, userHash] = await Promise.all([
    bcrypt.hash('AdminPass@123', 8),
    bcrypt.hash('ModPass@123', 8),
    bcrypt.hash('UserPass@123', 8),
  ]);

  await prisma.user.createMany({
    data: [
      { name: 'مدير الاختبار', phone: '770000101', role: 'admin', passwordHash: adminHash },
      { name: 'مشرف الاختبار', phone: '770000102', role: 'moderator', passwordHash: modHash },
      { name: 'زبون الاختبار', phone: '770000103', role: 'customer', passwordHash: userHash },
    ],
  });

  app = await buildApp({
    prisma,
    logger: false,
    config: {
      databaseUrl: TEST_DB_URL,
      jwtSecret: 'test-jwt-secret-masar-yemen-2026',
      storageDir: tempStorageDir,
      storageEncryptionKey: TEST_STORAGE_KEY,
      nodeEnv: 'test',
    },
  });
  await app.ready();

  // Authenticate all three roles
  const login = async (phone: string, password: string) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { phone, password },
    });
    expect(res.statusCode).toBe(200);
    return res.json().token as string;
  };

  adminToken = await login('770000101', 'AdminPass@123');
  modToken = await login('770000102', 'ModPass@123');
  customerToken = await login('770000103', 'UserPass@123');
});

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
  if (tempStorageDir) {
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  }
});

describe('Masar Yemen API Integration Suite', () => {
  let adminDriverId: string;
  let customerSubId: string;
  let verifyDocFileId: string;

  it('enforces RBAC: rejects unauthenticated (401) and customer (403) direct publishes, allows admin (201)', async () => {
    const body = {
      phone: '٧٧١١١٢٢٣٣',
      name: 'سائق اختبار إداري',
      vehicleType: 'صالون لاندكروزر',
      vehicleModel: 'لاندكروزر 2022',
      station: 'فرزة باب الكبير',
      verifiedLevel: 2,
      routes: [{ fromGov: 'تعز', toGov: 'عدن' }],
    };

    const unauth = await app.inject({ method: 'POST', url: '/api/v1/drivers', payload: body });
    expect(unauth.statusCode).toBe(401);

    const asCustomer = await app.inject({
      method: 'POST',
      url: '/api/v1/drivers',
      headers: { authorization: `Bearer ${customerToken}` },
      payload: body,
    });
    expect(asCustomer.statusCode).toBe(403);

    const asMod = await app.inject({
      method: 'POST',
      url: '/api/v1/drivers',
      headers: { authorization: `Bearer ${modToken}` },
      payload: body,
    });
    expect(asMod.statusCode).toBe(403);

    const asAdmin = await app.inject({
      method: 'POST',
      url: '/api/v1/drivers',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: body,
    });
    expect(asAdmin.statusCode).toBe(201);
    const json = asAdmin.json();
    expect(json.driver.normalizedPhone).toBe('771112233');
    expect(json.driver.status).toBe('admin_verified');
    expect(json.driver.carrier).toBe('يمن موبايل');
    adminDriverId = json.driver.id;

    // Confirm audit log created
    const audit = await prisma.auditLog.findFirst({
      where: { action: 'DRIVER_ADMIN_CREATE', entityId: adminDriverId },
    });
    expect(audit).not.toBeNull();
  });

  it('prevents duplicate drivers even with different Arabic digits or +967/00967 prefixes', async () => {
    const dupRes = await app.inject({
      method: 'POST',
      url: '/api/v1/drivers',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        phone: '+967 077-111-2233',
        name: 'محاولة تكرار',
        vehicleType: 'باص هايس',
        routes: [{ fromGov: 'صنعاء', toGov: 'عدن' }],
      },
    });
    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.json().error).toBe('DUPLICATE_DRIVER');
  });

  it('handles phone check states (available / exists_verified / pending_review / blocked)', async () => {
    // Exists verified
    const checkExists = await app.inject({
      method: 'GET',
      url: `/api/v1/phones/check?phone=${encodeURIComponent('00967 771112233')}`,
    });
    expect(checkExists.statusCode).toBe(200);
    expect(checkExists.json().status).toBe('exists_verified');
    expect(checkExists.json().suggestion).toBe('update_suggestion');

    // Available
    const checkAvail = await app.inject({
      method: 'GET',
      url: '/api/v1/phones/check?phone=732223344',
    });
    expect(checkAvail.json().status).toBe('available');
    expect(checkAvail.json().carrier).toBe('YOU');
  });

  it('prevents duplicates in pending submissions and protects private submitter details', async () => {
    // Trying to submit an already verified driver as customer_add must fail with 409
    const dupDriverSub = await app.inject({
      method: 'POST',
      url: '/api/v1/submissions',
      payload: {
        requestType: 'customer_add',
        phone: '0771112233',
        name: 'تكرار من زبون',
        vehicleType: 'باص هايس',
        routes: [{ fromGov: 'تعز', toGov: 'إب' }],
      },
    });
    expect(dupDriverSub.statusCode).toBe(409);
    expect(dupDriverSub.json().error).toBe('DUPLICATE_DRIVER');

    // Valid new submission
    const sub1 = await app.inject({
      method: 'POST',
      url: '/api/v1/submissions',
      payload: {
        requestType: 'customer_add',
        phone: '٧٣٢٢٢٣٣٤٤',
        name: 'سائق مقترح من زبون',
        vehicleType: 'باص هايس',
        station: 'فرزة الصباحة',
        routes: [{ fromGov: 'صنعاء', toGov: 'إب' }],
        submitterName: 'اسم خاص للمُضيف',
        submitterPhone: '779998877',
      },
    });
    expect(sub1.statusCode).toBe(201);
    const sub1Json = sub1.json();
    expect(sub1Json.submission.normalizedPhone).toBe('732223344');
    // Receipt must NOT leak submitter info
    expect(JSON.stringify(sub1Json)).not.toContain('اسم خاص للمُضيف');
    expect(JSON.stringify(sub1Json)).not.toContain('779998877');
    customerSubId = sub1Json.submission.id;

    // Duplicate pending submission with different format must fail with 409
    const dupPending = await app.inject({
      method: 'POST',
      url: '/api/v1/submissions',
      payload: {
        requestType: 'customer_add',
        phone: '+967 732-223-344',
        name: 'تكرار في المراجعة',
        vehicleType: 'باص هايس',
        routes: [{ fromGov: 'صنعاء', toGov: 'تعز' }],
      },
    });
    expect(dupPending.statusCode).toBe(409);
    expect(dupPending.json().error).toBe('DUPLICATE_PENDING');

    // Phone check now returns pending_review with zero private info
    const checkPending = await app.inject({
      method: 'GET',
      url: '/api/v1/phones/check?phone=732223344',
    });
    expect(checkPending.json().status).toBe('pending_review');
    expect(checkPending.body).not.toContain('اسم خاص للمُضيف');
  });

  it('encrypts private verification multipart uploads on disk and restricts access to staff only', async () => {
    const secretImageBytes = Buffer.from('FAKE_PNG_ID_CARD_SECRET_CONTENT_2026');
    const mp = buildMultipart(
      {
        requestType: 'driver_verify',
        phone: '713334455',
        name: 'سائق توثيق رسمي',
        vehicleType: 'صالون لاندكروزر',
        plateNumber: 'عدن 2/55441',
        station: 'فرزة كالتكس',
        guarantor: 'كفيل خاص سري للغاية',
        submitterName: 'اسم سري آخر',
        requestedLevel: '2',
        pledgeAccepted: 'true',
        routes: JSON.stringify([{ fromGov: 'عدن', toGov: 'حضرموت - المكلا' }]),
      },
      {
        fieldName: 'documents',
        fileName: 'driver-id.png',
        contentType: 'image/png',
        content: secretImageBytes,
      }
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/submissions',
      headers: { 'content-type': `multipart/form-data; boundary=${mp.boundary}` },
      payload: mp.payload,
    });
    expect(res.statusCode).toBe(201);
    const createdSubId = res.json().submission.id as string;
    expect(res.body).not.toContain('كفيل خاص سري للغاية');

    // Verify stored file on disk is encrypted (plaintext bytes do NOT appear)
    const files = await fs.readdir(tempStorageDir);
    expect(files.length).toBe(1);
    const rawOnDisk = await fs.readFile(path.join(tempStorageDir, files[0]));
    expect(rawOnDisk.includes(secretImageBytes)).toBe(false);

    // Fetch via admin submissions endpoint
    const adminSubs = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/submissions?status=pending',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminSubs.statusCode).toBe(200);
    const verifySub = (adminSubs.json().submissions as Array<{ id: string; docUrlsPrivate: Array<{ fileId: string }> }>).find(
      (s) => s.id === createdSubId
    );
    expect(verifySub?.docUrlsPrivate?.[0]?.fileId).toBeTruthy();
    verifyDocFileId = verifySub!.docUrlsPrivate[0].fileId;

    // Customer and unauth cannot fetch private document
    const unauthFile = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/files/${verifyDocFileId}`,
    });
    expect(unauthFile.statusCode).toBe(401);

    const custFile = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/files/${verifyDocFileId}`,
      headers: { authorization: `Bearer ${customerToken}` },
    });
    expect(custFile.statusCode).toBe(403);

    // Admin fetches decrypted file matching exact original bytes
    const adminFile = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/files/${verifyDocFileId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminFile.statusCode).toBe(200);
    expect(Buffer.compare(adminFile.rawPayload, secretImageBytes)).toBe(0);

    // Customer cannot decide moderation queue
    const custDecision = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/submissions/${customerSubId}/decision`,
      headers: { authorization: `Bearer ${customerToken}` },
      payload: { decision: 'approve_official' },
    });
    expect(custDecision.statusCode).toBe(403);

    // Admin approves customer submission as reviewed_verified
    const approveRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/submissions/${customerSubId}/decision`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { decision: 'approve_standard' },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json().driver.status).toBe('reviewed_verified');

    // Admin approves driver_verify as admin_verified
    const approveVerifyRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/submissions/${createdSubId}/decision`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { decision: 'approve_official', verifiedLevel: 2 },
    });
    expect(approveVerifyRes.statusCode).toBe(200);
    expect(approveVerifyRes.json().driver.status).toBe('admin_verified');
  });

  it('supports update_suggestion merge, reject, and block decisions with audit logs', async () => {
    // 1. Update suggestion to add a new route to existing adminDriverId (771112233)
    const sugRes = await app.inject({
      method: 'POST',
      url: '/api/v1/submissions',
      payload: {
        requestType: 'update_suggestion',
        phone: '771112233',
        name: 'سائق اختبار إداري',
        vehicleType: 'صالون لاندكروزر',
        routes: [{ fromGov: 'تعز', toGov: 'صنعاء' }],
      },
    });
    expect(sugRes.statusCode).toBe(201);

    const mergeRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/submissions/${sugRes.json().submission.id}/decision`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { decision: 'merge_with_existing' },
    });
    expect(mergeRes.statusCode).toBe(200);
    expect(mergeRes.json().driver.routes.length).toBe(2);

    // 2. Block a spam phone
    const spamRes = await app.inject({
      method: 'POST',
      url: '/api/v1/submissions',
      payload: {
        requestType: 'customer_add',
        phone: '708889900',
        name: 'رقم مخالف',
        vehicleType: 'سيارة صغيرة (خصوصي)',
        routes: [{ fromGov: 'صنعاء', toGov: 'عدن' }],
      },
    });
    expect(spamRes.statusCode).toBe(201);

    const blockRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/submissions/${spamRes.json().submission.id}/decision`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { decision: 'block', rejectionReason: 'رقم احتيالي' },
    });
    expect(blockRes.statusCode).toBe(200);

    const checkBlocked = await app.inject({
      method: 'GET',
      url: '/api/v1/phones/check?phone=708889900',
    });
    expect(checkBlocked.json().status).toBe('blocked');
  });

  it('handles delta sync accurately (updates, soft-deletes, suspensions) and hides private fields', async () => {
    const fullSync = await app.inject({ method: 'GET', url: '/api/v1/sync' });
    expect(fullSync.statusCode).toBe(200);
    const fullJson = fullSync.json();
    expect(fullJson.mode).toBe('full');
    expect(fullJson.drivers.length).toBe(3);

    // Ensure ZERO private fields appear in public sync payload
    const rawSyncBody = fullSync.body;
    for (const forbidden of [
      'submitterName',
      'submitterPhone',
      'guarantor',
      'docUrlsPrivate',
      'reporterName',
      'reporterPhone',
      'passwordHash',
      'كفيل خاص سري للغاية',
      'اسم خاص للمُضيف',
    ]) {
      expect(rawSyncBody).not.toContain(forbidden);
    }

    const watermark = fullJson.serverTime as string;

    // Wait a tiny bit so updatedAt > watermark strictly
    await new Promise((r) => setTimeout(r, 30));

    // Delete one driver (soft-delete) and add a fare
    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/drivers/${adminDriverId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(delRes.statusCode).toBe(200);

    const fareRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/fares',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        fromGov: 'تعز',
        toGov: 'عدن',
        busPrice: 12000,
        carPrice: 20000,
        privatePrice: 110000,
        currencyType: 'YER_ADEN',
        sourceNote: 'اختبار',
        isInternational: false,
      },
    });
    expect(fareRes.statusCode).toBe(201);

    const deltaSync = await app.inject({
      method: 'GET',
      url: `/api/v1/sync?since=${encodeURIComponent(watermark)}`,
    });
    expect(deltaSync.statusCode).toBe(200);
    const deltaJson = deltaSync.json();
    expect(deltaJson.mode).toBe('delta');
    expect(deltaJson.deletedDriverIds).toContain(adminDriverId);
    expect(deltaJson.fares.length).toBe(1);
    expect(deltaJson.fares[0].currencyType).toBe('YER_ADEN');
  });

  it('supports complaints, privacy removal requests, and JSON export/import deduplication', async () => {
    const repRes = await app.inject({
      method: 'POST',
      url: '/api/v1/reports',
      payload: {
        phone: '732223344',
        reason: 'مخالف للتسعيرة',
        details: 'طلب زيادة غير مبررة',
        reporterName: 'مبلّغ سري',
      },
    });
    expect(repRes.statusCode).toBe(201);
    expect(repRes.body).not.toContain('مبلّغ سري');

    const remRes = await app.inject({
      method: 'POST',
      url: '/api/v1/drivers/removal-request',
      payload: {
        phone: '732223344',
        kind: 'privacy_removal',
        reason: 'أرغب بحذف رقمي من الدليل',
      },
    });
    expect(remRes.statusCode).toBe(201);

    // Export
    const expRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/export',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(expRes.statusCode).toBe(200);
    const exported = expRes.json();
    expect(exported.drivers.length).toBeGreaterThanOrEqual(2);
    expect(exported.fares.length).toBe(1);

    // Import same payload + one Arabic-digit duplicate -> should NOT duplicate
    const impRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/import',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        drivers: [
          ...exported.drivers,
          {
            normalizedPhone: '+967 ٧٣٢٢٢٣٣٤٤',
            name: 'سائق مقترح من زبون',
            vehicleType: 'باص هايس',
            status: 'reviewed_verified',
            verifiedLevel: 1,
            routes: [{ fromGov: 'صنعاء', toGov: 'إب' }],
          },
        ],
        fares: exported.fares,
      },
    });
    expect(impRes.statusCode).toBe(200);

    const dupCount = await prisma.driver.count({ where: { normalizedPhone: '732223344' } });
    expect(dupCount).toBe(1);
  });
});
