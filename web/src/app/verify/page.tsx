'use client';

import React, { useState } from 'react';
import { CheckCircle2, FileLock2, ShieldCheck, Upload } from 'lucide-react';
import { API_BASE_URL, type PhoneCheckResponse } from '@/lib/api';
import { VEHICLE_TYPES, VERIFICATION_LEVELS } from '@/lib/constants';
import { normalizeYemenPhone } from '@/lib/phone';
import { PhoneCheckerInput } from '@/components/PhoneCheckerInput';
import { RouteBuilder, type RouteDraft } from '@/components/RouteBuilder';
import { useOffline } from '@/components/OfflineProvider';

export default function VerifyDriverPage() {
  const { isOnline, showToast } = useOffline();
  const [requestedLevel, setRequestedLevel] = useState<number>(2);
  const [phone, setPhone] = useState('');
  const [checkResult, setCheckResult] = useState<PhoneCheckResponse | null>(null);
  const [name, setName] = useState('');
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[2]);
  const [vehicleModel, setVehicleModel] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [station, setStation] = useState('');
  const [guarantor, setGuarantor] = useState('');
  const [notes, setNotes] = useState('');
  const [routes, setRoutes] = useState<RouteDraft[]>([{ fromGov: 'عدن', toGov: 'تعز' }]);
  const [files, setFiles] = useState<File[]>([]);
  const [pledgeAccepted, setPledgeAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []).slice(0, 3);
    setFiles(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isOnline) {
      setErrorMsg('رفع مرفقات التوثيق المشفّرة يتطلب اتصالاً بالإنترنت. يرجى المحاولة عند توفر الشبكة.');
      return;
    }

    const norm = normalizeYemenPhone(phone);
    if (!norm.valid || !norm.normalized) {
      setErrorMsg(norm.error || 'رقم الهاتف غير صالح');
      return;
    }

    if (checkResult?.status === 'blocked') {
      setErrorMsg('هذا الرقم محظور ولا يمكن توثيقه.');
      return;
    }

    if (!pledgeAccepted) {
      setErrorMsg('يجب الموافقة على تعهد صحة البيانات والالتزام بالتسعيرة.');
      return;
    }

    const formData = new FormData();
    formData.append('requestType', 'driver_verify');
    formData.append('phone', norm.normalized);
    formData.append('name', name.trim());
    formData.append('vehicleType', vehicleType);
    formData.append('vehicleModel', vehicleModel.trim());
    formData.append('plateNumber', plateNumber.trim());
    formData.append('station', station.trim());
    formData.append('guarantor', guarantor.trim());
    formData.append('submitterName', name.trim());
    formData.append('submitterPhone', norm.normalized);
    formData.append('notes', notes.trim());
    formData.append('requestedLevel', String(requestedLevel));
    formData.append('pledgeAccepted', 'true');
    formData.append('routes', JSON.stringify(routes));

    for (const file of files) {
      formData.append('documents', file);
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/submissions`, {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as { message?: string };
      if (!res.ok) {
        setErrorMsg(json.message || 'تعذر إرسال طلب التوثيق');
        return;
      }
      setSuccessMsg(json.message || 'تم إرسال طلب التوثيق بنجاح وسيُراجع قريباً.');
      showToast('تم إرسال طلب التوثيق والمرفقات المشفّرة بنجاح.', 'success');
      setPhone('');
      setName('');
      setVehicleModel('');
      setPlateNumber('');
      setStation('');
      setGuarantor('');
      setNotes('');
      setFiles([]);
      setPledgeAccepted(false);
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم لإرسال طلب التوثيق.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-ink-900">خدمة توثيق السائقين في جميع الخطوط</h1>
        <p className="text-sm text-ink-500 max-w-2xl">
          وثّق رقمك أو مكتب النقل الخاص بك للحصول على شارة التوثيق الرسمية وكسب ثقة المسافرين في
          جميع المحافظات. تُحفظ صور الهوية والرخصة في تخزين خاص مشفّر (AES-256) ولا تُعرض للعامة أبداً.
        </p>
      </div>

      {/* 3 Verification Levels */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {VERIFICATION_LEVELS.map((lvl) => {
          const selected = requestedLevel === lvl.level;
          return (
            <button
              key={lvl.level}
              type="button"
              onClick={() => setRequestedLevel(lvl.level)}
              className={`text-right rounded-2xl border p-4 sm:p-5 transition ${
                selected
                  ? 'bg-tealbrand-50 border-tealbrand-600 ring-2 ring-tealbrand-600/15'
                  : 'bg-white border-sand-300 hover:border-tealbrand-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-tealbrand-700">
                  <ShieldCheck className="w-4 h-4" />
                  {lvl.short}
                </span>
                {selected && (
                  <span className="rounded-full bg-tealbrand-600 text-white px-2 py-0.5 text-[10px] font-bold">
                    مُختار
                  </span>
                )}
              </div>
              <h2 className="text-sm font-bold text-ink-900">{lvl.title}</h2>
              <p className="text-xs text-ink-500 mt-1 leading-relaxed">{lvl.summary}</p>
              <ul className="mt-3 space-y-1 text-[11px] text-ink-700 list-disc list-inside">
                {lvl.requirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </button>
          );
        })}
      </section>

      {successMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
          <p className="font-semibold">{successMsg}</p>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 font-medium">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="masar-card p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <PhoneCheckerInput
              id="verify-phone"
              label="رقم التواصل المعتمد للسائق / المكتب"
              value={phone}
              onChange={setPhone}
              onCheckResult={setCheckResult}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-900 mb-1.5">
              الاسم الرباعي أو اسم المكتب <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="الاسم الكامل كما في البطاقة"
              className="masar-input"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-900 mb-1.5">
              نوع المركبة / النشاط <span className="text-red-600">*</span>
            </label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              className="masar-input"
            >
              {VEHICLE_TYPES.map((vt) => (
                <option key={vt} value={vt}>
                  {vt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-900 mb-1.5">
              الموديل / وصف المركبة
            </label>
            <input
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="مثال: تويوتا لاندكروزر 2022"
              className="masar-input"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-900 mb-1.5">
              رقم اللوحة (خاص بالمراجعة)
            </label>
            <input
              type="text"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              placeholder="مثال: عدن 2/45120"
              className="masar-input"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-900 mb-1.5">
              الفرزة أو موقع المكتب
            </label>
            <input
              type="text"
              value={station}
              onChange={(e) => setStation(e.target.value)}
              placeholder="مثال: فرزة كالتكس - عدن"
              className="masar-input"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-900 mb-1.5">
              الضمين / عاقل الفرزة (خاص)
            </label>
            <input
              type="text"
              value={guarantor}
              onChange={(e) => setGuarantor(e.target.value)}
              placeholder="الاسم ورقم التواصل للتحقق"
              className="masar-input"
            />
          </div>
        </div>

        <RouteBuilder routes={routes} onChange={setRoutes} />

        {/* Encrypted Private Document Upload */}
        <div className="rounded-2xl border border-dashed border-tealbrand-300 bg-tealbrand-50/60 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-tealbrand-800">
            <FileLock2 className="w-4 h-4 shrink-0" />
            <span>مرفقات التحقق السرية (البطاقة الشخصية / رخصة القيادة / ترخيص المكتب)</span>
          </div>
          <p className="text-xs text-tealbrand-800/80">
            يُشفّر كل ملف مباشرة عند الرفع ولا يُتاح الاطلاع عليه إلا لفريق الإدارة فقط (حتى 3 ملفات:
            JPG, PNG, WebP, PDF بحد أقصى 5 ميجابايت لكل ملف).
          </p>
          <label className="inline-flex items-center gap-2 rounded-xl bg-white border border-tealbrand-200 px-3.5 py-2 text-xs font-semibold text-tealbrand-700 cursor-pointer hover:bg-tealbrand-50 transition">
            <Upload className="w-4 h-4" />
            <span>{files.length > 0 ? `تم اختيار ${files.length} ملف` : 'اختيار صور / ملفات التحقق'}</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          {files.length > 0 && (
            <ul className="text-xs text-ink-700 space-y-1 pt-1">
              {files.map((f, i) => (
                <li key={i} className="tabular-nums">
                  • {f.name} ({(f.size / 1024).toFixed(0)} KB)
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-ink-900 mb-1.5">
            ملاحظات إضافية للمسافرين
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مواعيد الرحلات، توفر شحن الأمانات، أو خدمات العائلات..."
            className="masar-input"
          />
        </div>

        <label className="flex items-start gap-2.5 rounded-xl bg-sand-100 border border-sand-300 p-3.5 cursor-pointer">
          <input
            type="checkbox"
            checked={pledgeAccepted}
            onChange={(e) => setPledgeAccepted(e.target.checked)}
            className="mt-1 w-4 h-4 accent-tealbrand-600"
          />
          <span className="text-xs leading-relaxed text-ink-900 font-medium">
            أتعهد بأن جميع البيانات والمرفقات المقدمة صحيحة وتخصني شخصياً أو مكتبي، وألتزم بالتعامل
            الأمين والالتزام بالتسعيرة الرسمية والاسترشادية وإشعار الإدارة عند تغيير الرقم أو إيقاف
            العمل.
          </span>
        </label>

        <button type="submit" disabled={submitting} className="masar-btn-primary w-full py-3">
          <ShieldCheck className="w-4 h-4" />
          {submitting ? 'جارٍ التشفير والإرسال...' : `إرسال طلب التوثيق (المستوى ${requestedLevel})`}
        </button>
      </form>
    </div>
  );
}
