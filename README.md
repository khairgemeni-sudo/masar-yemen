# مسار اليمن — Masar Yemen

منصة متكاملة (Offline-First) لدليل أرقام السائقين ومكاتب النقل والتسعيرة الرسمية والاسترشادية بين المحافظات اليمنية والرحلات الدولية.

## البنية التقنية (Monorepo)

- **`/server`**: Node.js 22 + TypeScript + Fastify 5 + Prisma ORM 6 + PostgreSQL 16.
  - منع التكرار الصارم عبر `UNIQUE Index` على `normalized_phone` في جدول `drivers` + `Partial Unique Index` في PostgreSQL لمنع تكرار الطلبات المعلقة في `pending_submissions`.
  - أداة [`normalizeYemenPhone`](server/src/utils/phone.ts) لتحويل الأرقام العربية (`٠-٩`) والفارسية (`۰-۹`)، إزالة `+967` / `00967` / `967` / `0`، والتحقق من 9 أرقام وتحديد الشبكة اليمنية (يمن موبايل، YOU، سبأفون، واي).
  - مزامنة تفاضلية (Delta Sync) عبر `GET /api/v1/sync?since=<ISO_TIMESTAMP>` تشمل السجلات المحدثة والمحذوفة (`deletedDriverIds`, `deletedFareIds`).
  - مصادقة JWT وصلاحيات أدوار (`admin` / `moderator` / `customer`) مع Rate Limiting وتخزين مشفّر (`AES-256-GCM`) لمرفقات التوثيق السرية.
  - سجل عمليات شامل (`audit_logs`) ونسخ احتياطي واستيراد بصيغة JSON مع منع التكرار.
- **`/web`**: Next.js 15 (App Router) + TypeScript + TailwindCSS + PWA + Dexie.js (IndexedDB).
  - واجهة عربية كاملة (`dir="rtl"`) متجاوبة للجوال أولاً.
  - بحث وتصفية وحاسبة أجرة ومفضلة وحجز سريع تعمل **100% بدون إنترنت** من IndexedDB.
  - طابور إرسال محلي (Outbox Queue) يحفظ الإضافات والبلاغات وطلبات الخصوصية أثناء انقطاع الإنترنت ويرسلها تلقائياً فور عودة الاتصال.
  - لوحة تحكم إدارة محمية في المسار `/admin`.

---

## التشغيل السريع محلياً

### 1. تشغيل قاعدة البيانات (PostgreSQL) عبر Docker
```bash
docker compose up -d db
```

### 2. تهيئة وتشغيل السيرفر
```bash
cd server
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

سيعمل السيرفر على: `http://localhost:4000` (نقطة الفحص: `/health`).

### 3. تشغيل الواجهة في طرفية ثانية
```bash
cd ../web
npm install
npm run dev
```

ستعمل الواجهة على: `http://localhost:3000`.

### 4. تشغيل الاختبارات الآلية (Unit & Integration)
تأكد من وجود قاعدة البيانات الاختبارية `masar_yemen_test`:
```bash
docker compose exec -T db psql -U masar -d postgres -c "CREATE DATABASE masar_yemen_test;"
cd server
npm test
```

---

## حسابات التجربة الافتراضية (Seed)

> ⚠️ **تنبيه أمني**: غيّر كلمات المرور هذه ومتغيرات البيئة `JWT_SECRET` و`STORAGE_ENCRYPTION_KEY` فوراً قبل النشر للإنتاج.

| الدور | رقم الهاتف | كلمة المرور |
|---|---|---|
| مدير النظام (Admin) | `770000001` | `Admin@Masar2026` |
| مشرف المراجعة (Moderator) | `770000002` | `Mod@Masar2026` |
| مستخدم عادي (Customer) | `770000003` | `User@Masar2026` |

---

## النشر على استضافة أمازون (AWS) أو أي خادم Docker

### الخيار الموصى به (EC2 / Lightsail + Docker Compose)
1. انسخ ملف البيئة وعدّل القيم السرية وروابط الدومين:
   ```bash
   cp .env.example .env
   ```
   اضبط القيم التالية على الأقل:
   - `POSTGRES_PASSWORD` (كلمة مرور قوية)
   - `JWT_SECRET` (نص عشوائي لا يقل عن 32 حرفاً)
   - `STORAGE_ENCRYPTION_KEY` (مفتاح قوي لتشفير صور البطائق ورخص القيادة)
   - `CORS_ORIGIN=https://your-domain.com`
   - `NEXT_PUBLIC_API_URL=https://api.your-domain.com`
2. شغّل المنظومة كاملة:
   ```bash
   docker compose up -d --build
   ```
3. (اختياري) تعبئة البيانات الأولية عند التشغيل الأول فقط:
   ```bash
   docker compose exec server npx prisma db seed
   ```
4. ضع Reverse Proxy (مثل **Nginx** أو **Caddy** مع شهادة SSL/HTTPS تلقائية)، لأن Service Worker وتثبيت PWA يتطلبان `HTTPS` في الإنتاج.
5. **اختياري مع خدمات AWS المُدارة**:
   - يمكن استخدام **Amazon RDS (PostgreSQL)** عبر تغيير قيمة `DATABASE_URL` فقط.
   - لحفظ صور التحقق على **Amazon S3** (بدل المجلد المحلي المشفّر)، يُنصح بإنشاء Bucket خاص (Block All Public Access) مع تفعيل تشفير SSE-KMS وإضافة متغيرات `S3_BUCKET` و`S3_REGION` والمفاتيح الموضحة في `.env.example`.

---

## الخصوصية والأمان

- تخضع جميع الردود العامة (`/api/v1/sync`, `/api/v1/drivers`, `/api/v1/phones/check`) لمرشّح حقول صارم (`serializePublicDriver`) يمنع تسريب بيانات المُضيفين والمبلّغين والضمين ومرفقات الهوية وكلمات المرور.
- جميع مرفقات توثيق السائقين تُخزَّن مشفّرة (`AES-256-GCM`) ولا تُتاح إلا عبر المسار المحمي `GET /api/v1/admin/files/:fileId` بصلاحية الإدارة أو المشرف فقط.
