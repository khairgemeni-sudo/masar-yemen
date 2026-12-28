'use client';

import React, { useState } from 'react';
import { CheckCircle2, Info, PlusCircle, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { apiFetch, ApiError, type PhoneCheckResponse } from '@/lib/api';
import { VEHICLE_TYPES } from '@/lib/constants';
import { normalizeYemenPhone } from '@/lib/phone';
import { enqueueOutboxItem } from '@/lib/offline/syncEngine';
import { PhoneCheckerInput } from '@/components/PhoneCheckerInput';
import { RouteBuilder, type RouteDraft } from '@/components/RouteBuilder';
import { useOffline } from '@/components/OfflineProvider';

export default function AddDriverPage() {
  const { isOnline, refreshCounts, showToast } = useOffline();
  const [requestType, setRequestType] = useState<'customer_add' | 'update_suggestion'>('customer_add');
  const [phone, setPhone] = useState('');
  const [checkResult, setCheckResult] = useState<PhoneCheckResponse | null>(null);
  const [name, setName] = useState('');
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[1]);
  const [vehicleModel, setVehicleModel] = useState('');
  const [station, setStation] = useState('');
  const [notes, setNotes] = useState('');
  const [routes, setRoutes] = useState<RouteDraft[]>([{ fromGov: 'تعز', toGov: 'عدن' }]);
  const [submitterName, setSubmitterName] = useState('');
  const [submitterPhone, setSubmitterPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSuggestUpdate = (res: PhoneCheckResponse) => {
    setRequestType('update_suggestion');
    if (res.driver) {
      setName(res.driver.name);
      setVehicleType(res.driver.vehicleType);
      setVehicleModel(res.driver.vehicleModel || '');
      setStation(res.driver.station || '');
    }
    showToast('تم التبديل إلى وضع اقتراح تحديث / إضافة خط جديد لهذا الرقم.', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const norm = normalizeYemenPhone(phone);
    if (!norm.valid || !norm.normalized) {
      setErrorMsg(norm.error || 'الرجاء إدخال رقم يمني صحيح');
      return;
    }

    if (requestType === 'customer_add' && checkResult?.status === 'exists_verified') {
      setErrorMsg('هذا الرقم موجود وموثق مسبقاً — اضغط زر التبديل لاقتراح خط جديد أو تحديث بياناته.');
      return;
    }

    if (checkResult?.status === 'blocked') {
      setErrorMsg('هذا الرقم محظور ولا يمكن إرساله.');
      return;
    }

    if (requestType === 'customer_add' && checkResult?.status === 'pending_review') {
      setErrorMsg('يوجد طلب قيد المراجعة لهذا الرقم مسبقاً.');
      return;
    }

    const payload = {
      requestType,
      phone: norm.normalized,
      name: name.trim(),
      vehicleType,
      vehicleModel: vehicleModel.trim() || undefined,
      station: station.trim() || undefined,
      notes: notes.trim() || undefined,
      routes,
      submitterName: submitterName.trim() || undefined,
      submitterPhone: submitterPhone.trim() || undefined,
    };

    setSubmitting(true);
    try {
      if (!isOnline) {
        await enqueueOutboxItem({
          kind: 'submission',
          endpoint: '/api/v1/submissions',
          payload,
        });
        await refreshCounts();
        setSuccessMsg(
          'أنت حالياً بدون إنترنت — تم حفظ الطلب بأمان في قائمة الانتظار المحلية وسيُرسل تلقائياً فور عودة الاتصال.'
        );
        setPhone('');
        setName('');
        setNotes('');
        return;
      }

      const res = await apiFetch<{ message: string }>('/api/v1/submissions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSuccessMsg(res.message);
      showToast('تم إرسال الرقم إلى قائمة المراجعة بنجاح.', 'success');
      setPhone('');
      setName('');
      setVehicleModel('');
      setStation('');
      setNotes('');
      setRequestType('customer_add');
      setCheckResult(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        await enqueueOutboxItem({
          kind: 'submission',
          endpoint: '/api/v1/submissions',
          payload,
        });
        await refreshCounts();
        setSuccessMsg('تعذر الوصول للخادم حالياً — حُفظ الطلب محلياً وسيُرسل فور عودة الاتصال.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-ink-900">
          {requestType === 'update_suggestion'
            ? 'اقتراح إضافة خط أو تحديث بيانات'
            : 'إضافة رقم سائق أو مكتب نقل'}
        </h1>
        <p className="text-sm text-ink-500">
          يتم تطبيع الرقم تلقائياً (تحويل الأرقام العربية وإزالة +967) وفحصه فوراً لمنع التكرار قبل
          الإرسال. تذهب أرقام المساهمين لقائمة المراجعة للحفاظ على موثوقية الدليل.
        </p>
      </div>

      {/* Mode toggle banner */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-sand-200 border border-sand-300">
        <button
          type="button"
          onClick={() => setRequestType('customer_add')}
          className={`rounded-xl py-2.5 text-sm font-semibold transition ${
            requestType === 'customer_add'
              ? 'bg-white text-tealbrand-700 shadow-sm'
              : 'text-ink-600 hover:text-ink-900'
          }`}
        >
          إضافة رقم جديد
        </button>
        <button
          type="button"
          onClick={() => setRequestType('update_suggestion')}
          className={`rounded-xl py-2.5 text-sm font-semibold transition ${
            requestType === 'update_suggestion'
              ? 'bg-white text-tealbrand-700 shadow-sm'
              : 'text-ink-600 hover:text-ink-900'
          }`}
        >
          تحديث / خط إضافي
        </button>
      </div>

      {successMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">{successMsg}</p>
            <Link href="/" className="inline-block text-xs font-bold underline text-emerald-800">
              العودة إلى الدليل
            </Link>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 font-medium">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="masar-card p-5 sm:p-6 space-y-5">
        <PhoneCheckerInput
          id="add-driver-phone"
          value={phone}
          onChange={setPhone}
          onCheckResult={setCheckResult}
          onSuggestUpdate={handleSuggestUpdate}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="add-name" className="block text-sm font-semibold text-ink-900 mb-1.5">
              اسم السائق أو المكتب <span className="text-red-600">*</span>
            </label>
            <input
              id="add-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: أبو سالم / مكتب الوفاء"
              className="masar-input"
            />
          </div>

          <div>
            <label htmlFor="add-vehicle" className="block text-sm font-semibold text-ink-900 mb-1.5">
              نوع المركبة <span className="text-red-600">*</span>
            </label>
            <select
              id="add-vehicle"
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="add-model" className="block text-sm font-semibold text-ink-900 mb-1.5">
              موديل المركبة (اختياري)
            </label>
            <input
              id="add-model"
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="مثال: تويوتا هايس 2021"
              className="masar-input"
            />
          </div>

          <div>
            <label htmlFor="add-station" className="block text-sm font-semibold text-ink-900 mb-1.5">
              الفرزة / نقطة الانطلاق
            </label>
            <input
              id="add-station"
              type="text"
              value={station}
              onChange={(e) => setStation(e.target.value)}
              placeholder="مثال: فرزة باب الكبير - تعز"
              className="masar-input"
            />
          </div>
        </div>

        <RouteBuilder routes={routes} onChange={setRoutes} />

        <div>
          <label htmlFor="add-notes" className="block text-sm font-semibold text-ink-900 mb-1.5">
            ملاحظات وتجربة السفر
          </label>
          <textarea
            id="add-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مواعيد الانطلاق، جودة التكييف، أو الالتزام بالتسعيرة..."
            className="masar-input"
          />
        </div>

        <div className="rounded-2xl bg-sand-100 border border-sand-300 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-700">
            <Info className="w-4 h-4 text-tealbrand-700 shrink-0" />
            <span>بيانات المُضيف (اختياري — سرية تماماً ولا تُعرض للعامة)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={submitterName}
              onChange={(e) => setSubmitterName(e.target.value)}
              placeholder="اسمك (للمراجعة فقط)"
              className="masar-input bg-white"
            />
            <input
              type="tel"
              dir="ltr"
              value={submitterPhone}
              onChange={(e) => setSubmitterPhone(e.target.value)}
              placeholder="رقمك (للمراجعة فقط)"
              className="masar-input bg-white text-left tabular-nums"
            />
          </div>
        </div>

        <button type="submit" disabled={submitting} className="masar-btn-primary w-full py-3">
          <PlusCircle className="w-4 h-4" />
          {submitting
            ? 'جارٍ الإرسال...'
            : requestType === 'update_suggestion'
              ? 'إرسال اقتراح التحديث للمراجعة'
              : 'إرسال الرقم لقائمة المراجعة'}
        </button>

        <p className="text-center text-xs text-ink-500">
          هل أنت سائق أو صاحب مكتب نقل؟{' '}
          <Link href="/verify" className="text-tealbrand-700 font-semibold hover:underline inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            قدّم طلب توثيق رسمي
          </Link>
        </p>
      </form>
    </div>
  );
}
