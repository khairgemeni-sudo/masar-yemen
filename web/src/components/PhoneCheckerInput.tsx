'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Ban, ArrowLeftRight } from 'lucide-react';
import { apiFetch, type PhoneCheckResponse } from '@/lib/api';
import { normalizeYemenPhone } from '@/lib/phone';
import { carrierBadgeClass } from '@/lib/constants';
import { getLocalDb } from '@/lib/offline/db';
import { useOffline } from './OfflineProvider';

interface PhoneCheckerInputProps {
  value: string;
  onChange: (raw: string) => void;
  onCheckResult?: (result: PhoneCheckResponse | null) => void;
  onSuggestUpdate?: (result: PhoneCheckResponse) => void;
  label?: string;
  required?: boolean;
  id?: string;
}

export function PhoneCheckerInput({
  value,
  onChange,
  onCheckResult,
  onSuggestUpdate,
  label = 'رقم الهاتف اليمني',
  required = true,
  id = 'phone-input',
}: PhoneCheckerInputProps) {
  const { isOnline } = useOffline();
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<PhoneCheckResponse | null>(null);

  const localNorm = value.trim() ? normalizeYemenPhone(value) : null;

  useEffect(() => {
    if (!value.trim()) {
      setCheckResult(null);
      onCheckResult?.(null);
      return;
    }

    const norm = normalizeYemenPhone(value);
    if (!norm.valid || !norm.normalized) {
      const invalidRes: PhoneCheckResponse = {
        valid: false,
        status: 'invalid',
        message: norm.error || 'رقم الهاتف غير صالح',
      };
      setCheckResult(invalidRes);
      onCheckResult?.(invalidRes);
      return;
    }

    const timer = window.setTimeout(async () => {
      setChecking(true);
      try {
        if (isOnline) {
          const data = await apiFetch<PhoneCheckResponse>(
            `/api/v1/phones/check?phone=${encodeURIComponent(norm.normalized!)}`
          );
          setCheckResult(data);
          onCheckResult?.(data);
        } else {
          // Offline instant check against local IndexedDB cache
          const db = getLocalDb();
          const existing = db
            ? await db.drivers.where('normalizedPhone').equals(norm.normalized!).first()
            : undefined;
          const res: PhoneCheckResponse = existing
            ? {
                valid: true,
                status: 'exists_verified',
                normalized: norm.normalized,
                formatted: norm.formatted,
                carrier: norm.carrier,
                message: 'هذا الرقم موجود مسبقاً في نسختك المحلية من الدليل. يمكنك اقتراح تحديث بياناته.',
                suggestion: 'update_suggestion',
                driver: existing,
              }
            : {
                valid: true,
                status: 'available',
                normalized: norm.normalized,
                formatted: norm.formatted,
                carrier: norm.carrier,
                message: 'الرقم غير موجود محلياً (سيتم الفحص النهائي على الخادم عند المزامنة).',
              };
          setCheckResult(res);
          onCheckResult?.(res);
        }
      } catch {
        const fallback: PhoneCheckResponse = {
          valid: true,
          status: 'check_unavailable',
          normalized: norm.normalized,
          formatted: norm.formatted,
          carrier: norm.carrier,
          message: 'تعذر الفحص اللحظي من الخادم — سيتم التحقق من عدم التكرار عند الإرسال.',
        };
        setCheckResult(fallback);
        onCheckResult?.(fallback);
      } finally {
        setChecking(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, isOnline]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-semibold text-ink-900">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
        {localNorm?.valid && localNorm.carrier && (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${carrierBadgeClass(localNorm.carrier)}`}
          >
            {localNorm.carrier}
          </span>
        )}
      </div>

      <input
        id={id}
        type="tel"
        dir="ltr"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="771 234 567 أو +967 ٧٧١٢٣٤٥٦٧"
        className="masar-input text-left font-medium tabular-nums"
      />

      {localNorm?.valid && localNorm.normalized && (
        <div className="text-xs text-ink-500 flex items-center gap-2">
          <span>الرقم المطبّع:</span>
          <span className="font-mono font-semibold text-ink-900 tabular-nums" dir="ltr">
            {localNorm.normalized}
          </span>
          {checking && <span className="text-tealbrand-600">جارٍ فحص التكرار...</span>}
        </div>
      )}

      {checkResult && checkResult.status === 'invalid' && value.trim().length >= 3 && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{checkResult.message}</span>
        </div>
      )}

      {checkResult && checkResult.status === 'available' && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{checkResult.message}</span>
        </div>
      )}

      {checkResult &&
        (checkResult.status === 'pending_review' ||
          checkResult.status === 'check_unavailable') && (
          <div className="flex items-start gap-2 rounded-xl border border-ochre-200 bg-ochre-50 px-3 py-2.5 text-xs text-ochre-800">
            <Clock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{checkResult.message}</span>
          </div>
        )}

      {checkResult && checkResult.status === 'blocked' && (
        <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-900 font-medium">
          <Ban className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{checkResult.message}</span>
        </div>
      )}

      {checkResult && checkResult.status === 'exists_verified' && (
        <div className="rounded-xl border border-tealbrand-200 bg-tealbrand-50 px-3.5 py-3 text-xs text-tealbrand-900 space-y-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-tealbrand-700" />
            <div>
              <p className="font-semibold">{checkResult.message}</p>
              {checkResult.driver && (
                <p className="text-tealbrand-800 mt-1">
                  المسجّل حالياً: <strong>{checkResult.driver.name}</strong> —{' '}
                  {checkResult.driver.vehicleType}
                  {checkResult.driver.routes.length > 0 && (
                    <>
                      {' '}
                      (
                      {checkResult.driver.routes
                        .slice(0, 2)
                        .map((r) => `${r.fromGov} ← ${r.toGov}`)
                        .join('، ')}
                      )
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
          {onSuggestUpdate && (
            <button
              type="button"
              onClick={() => onSuggestUpdate(checkResult)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-tealbrand-600 hover:bg-tealbrand-700 text-white px-3 py-1.5 text-xs font-semibold transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              التبديل إلى اقتراح إضافة خط جديد / تحديث بيانات
            </button>
          )}
        </div>
      )}
    </div>
  );
}
