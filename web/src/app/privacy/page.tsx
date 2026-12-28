'use client';

import React, { useState } from 'react';
import { CheckCircle2, FileWarning, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { normalizeYemenPhone } from '@/lib/phone';
import { REPORT_REASONS } from '@/lib/constants';
import { enqueueOutboxItem } from '@/lib/offline/syncEngine';
import { useOffline } from '@/components/OfflineProvider';

export default function PrivacyPage() {
  const { isOnline, refreshCounts, showToast } = useOffline();

  // Privacy removal/edit request state
  const [remPhone, setRemPhone] = useState('');
  const [remKind, setRemKind] = useState<'privacy_removal' | 'privacy_edit'>('privacy_removal');
  const [remReason, setRemReason] = useState('');
  const [remDetails, setRemDetails] = useState('');
  const [remSuccess, setRemSuccess] = useState<string | null>(null);
  const [remError, setRemError] = useState<string | null>(null);
  const [remBusy, setRemBusy] = useState(false);

  // Complaint report state
  const [repPhone, setRepPhone] = useState('');
  const [repReason, setRepReason] = useState<string>(REPORT_REASONS[0]);
  const [repDetails, setRepDetails] = useState('');
  const [repSuccess, setRepSuccess] = useState<string | null>(null);
  const [repBusy, setRepBusy] = useState(false);

  const submitRemovalRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRemError(null);
    setRemSuccess(null);

    const norm = normalizeYemenPhone(remPhone);
    if (!norm.valid || !norm.normalized) {
      setRemError(norm.error || 'أدخل رقم هاتف يمني صحيح');
      return;
    }

    const payload = {
      phone: norm.normalized,
      kind: remKind,
      reason: remReason.trim() || (remKind === 'privacy_removal' ? 'طلب حذف رقمي' : 'طلب تعديل بياناتي'),
      details: remDetails.trim() || undefined,
    };

    setRemBusy(true);
    try {
      if (!isOnline) {
        await enqueueOutboxItem({
          kind: 'removal_request',
          endpoint: '/api/v1/drivers/removal-request',
          payload,
        });
        await refreshCounts();
        setRemSuccess('حُفظ طلبك محلياً وسيُرسل تلقائياً فور عودة الاتصال بالإنترنت.');
        setRemPhone('');
        setRemReason('');
        setRemDetails('');
        return;
      }

      const res = await apiFetch<{ message: string }>('/api/v1/drivers/removal-request', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setRemSuccess(res.message);
      showToast('تم تسجيل طلب الخصوصية بنجاح.', 'success');
      setRemPhone('');
      setRemReason('');
      setRemDetails('');
    } catch (err) {
      if (err instanceof ApiError) {
        setRemError(err.message);
      } else {
        await enqueueOutboxItem({
          kind: 'removal_request',
          endpoint: '/api/v1/drivers/removal-request',
          payload,
        });
        await refreshCounts();
        setRemSuccess('تعذر الاتصال حالياً — حُفظ الطلب محلياً وسيُرسل لاحقاً.');
      }
    } finally {
      setRemBusy(false);
    }
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setRepSuccess(null);
    setRepBusy(true);
    const payload = {
      phone: repPhone.trim() || undefined,
      reason: repReason,
      details: repDetails.trim() || undefined,
    };

    try {
      if (!isOnline) {
        await enqueueOutboxItem({
          kind: 'report',
          endpoint: '/api/v1/reports',
          payload,
        });
        await refreshCounts();
        setRepSuccess('حُفظ البلاغ محلياً وسيُرسل فور عودة الإنترنت.');
      } else {
        const res = await apiFetch<{ message: string }>('/api/v1/reports', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setRepSuccess(res.message);
      }
      setRepPhone('');
      setRepDetails('');
    } catch {
      await enqueueOutboxItem({
        kind: 'report',
        endpoint: '/api/v1/reports',
        payload,
      });
      await refreshCounts();
      setRepSuccess('حُفظ البلاغ محلياً في قائمة الانتظار.');
    } finally {
      setRepBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-ink-900">الخصوصية والتوثيق والبلاغات</h1>
        <p className="text-sm text-ink-500">
          نلتزم بحماية بيانات السائقين والمبلغين والمشاركين، وبمنح كل سائق الحق الكامل في تعديل أو
          حذف رقمه من الدليل في أي وقت.
        </p>
      </div>

      {/* Policy Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="masar-card p-5 space-y-2">
          <div className="w-9 h-9 rounded-xl bg-tealbrand-50 text-tealbrand-700 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-ink-900">سياسة خصوصية الأرقام والمرفقات</h2>
          <p className="text-xs text-ink-600 leading-relaxed">
            لا تُعرض بيانات المُضيفين أو المبلّغين أو صور البطاقة الشخصية ورخص القيادة في أي واجهة
            عامة. تُحفظ مرفقات التوثيق مشفّرة بالكامل ولا يطّلع عليها إلا فريق الإدارة المخوّل.
          </p>
        </article>

        <article className="masar-card p-5 space-y-2">
          <div className="w-9 h-9 rounded-xl bg-ochre-50 text-ochre-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-ink-900">آلية المراجعة والتوثيق</h2>
          <p className="text-xs text-ink-600 leading-relaxed">
            كل رقم يضيفه المسافرون يخضع للتطبيع ومنع التكرار والمراجعة اليدوية قبل النشر. الأرقام
            التي تتجاوز فحص الهوية والفرزة تحصل على شارة التوثيق الرسمية من الإدارة.
          </p>
        </article>

        <article className="masar-card p-5 space-y-2">
          <div className="w-9 h-9 rounded-xl bg-sand-200 text-ink-900 flex items-center justify-center">
            <FileWarning className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-ink-900">ميثاق المشاركة الفعّالة</h2>
          <p className="text-xs text-ink-600 leading-relaxed">
            يرجى عدم نشر أرقام شخصية لا تعمل في النقل العام، وعدم رفع بلاغات كيدية. هدف المنصة هو
            تسهيل سفر الناس بأمان وبأجور واضحة ومعلنة.
          </p>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Removal / Edit Request Form */}
        <form onSubmit={submitRemovalRequest} className="masar-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-ink-900 font-bold text-base">
            <Trash2 className="w-5 h-5 text-red-600" />
            <h2>حق السائق: طلب حذف أو تعديل رقم</h2>
          </div>

          {remSuccess && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              {remSuccess}
            </div>
          )}
          {remError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 font-semibold">
              {remError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRemKind('privacy_removal')}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                remKind === 'privacy_removal'
                  ? 'bg-red-50 border-red-300 text-red-700'
                  : 'bg-sand-50 border-sand-300 text-ink-700'
              }`}
            >
              حذف الرقم نهائياً
            </button>
            <button
              type="button"
              onClick={() => setRemKind('privacy_edit')}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                remKind === 'privacy_edit'
                  ? 'bg-tealbrand-50 border-tealbrand-300 text-tealbrand-700'
                  : 'bg-sand-50 border-sand-300 text-ink-700'
              }`}
            >
              تعديل بيانات الرقم
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">
              رقم الهاتف المعني <span className="text-red-600">*</span>
            </label>
            <input
              type="tel"
              dir="ltr"
              required
              value={remPhone}
              onChange={(e) => setRemPhone(e.target.value)}
              placeholder="771234567"
              className="masar-input text-left tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">السبب</label>
            <input
              type="text"
              required
              value={remReason}
              onChange={(e) => setRemReason(e.target.value)}
              placeholder="مثال: توقفت عن العمل أو الرقم شخصي"
              className="masar-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">
              تفاصيل إضافية (اختياري)
            </label>
            <textarea
              rows={2}
              value={remDetails}
              onChange={(e) => setRemDetails(e.target.value)}
              placeholder="أوضح التعديل المطلوب إن وجد..."
              className="masar-input"
            />
          </div>

          <button type="submit" disabled={remBusy} className="masar-btn-primary w-full">
            {remBusy ? 'جارٍ الإرسال...' : 'إرسال طلب الخصوصية'}
          </button>
        </form>

        {/* General Complaint Form */}
        <form onSubmit={submitComplaint} className="masar-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-ink-900 font-bold text-base">
            <FileWarning className="w-5 h-5 text-ochre-600" />
            <h2>الإبلاغ عن رقم مغلق أو مخالف</h2>
          </div>

          {repSuccess && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              {repSuccess}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">
              رقم السائق / المكتب
            </label>
            <input
              type="tel"
              dir="ltr"
              value={repPhone}
              onChange={(e) => setRepPhone(e.target.value)}
              placeholder="771234567"
              className="masar-input text-left tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">سبب البلاغ</label>
            <select
              value={repReason}
              onChange={(e) => setRepReason(e.target.value)}
              className="masar-input"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">
              وصف البلاغ (سري للغاية)
            </label>
            <textarea
              rows={4}
              value={repDetails}
              onChange={(e) => setRepDetails(e.target.value)}
              placeholder="اذكر التفاصيل لمساعدة فريق المراجعة..."
              className="masar-input"
            />
          </div>

          <button type="submit" disabled={repBusy} className="masar-btn-secondary w-full">
            {repBusy ? 'جارٍ الإرسال...' : 'إرسال البلاغ للإدارة'}
          </button>
        </form>
      </div>
    </div>
  );
}
