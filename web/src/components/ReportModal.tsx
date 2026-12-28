'use client';

import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { apiFetch, type PublicDriver } from '@/lib/api';
import { REPORT_REASONS } from '@/lib/constants';
import { enqueueOutboxItem } from '@/lib/offline/syncEngine';
import { useOffline } from './OfflineProvider';

interface ReportModalProps {
  driver: PublicDriver;
  onClose: () => void;
}

export function ReportModal({ driver, onClose }: ReportModalProps) {
  const { isOnline, refreshCounts, showToast } = useOffline();
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      driverId: driver.id,
      phone: driver.normalizedPhone,
      reason,
      details: details.trim() || undefined,
      reporterName: reporterName.trim() || undefined,
    };

    try {
      if (!isOnline) {
        await enqueueOutboxItem({
          kind: 'report',
          endpoint: '/api/v1/reports',
          payload,
        });
        await refreshCounts();
        showToast('أنت بدون إنترنت — تم حفظ البلاغ محلياً وسيُرسل تلقائياً فور عودة الاتصال.', 'warning');
        onClose();
        return;
      }

      await apiFetch('/api/v1/reports', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('تم إرسال البلاغ بنجاح وسيُراجع من الإدارة بسرية تامة.', 'success');
      onClose();
    } catch {
      await enqueueOutboxItem({
        kind: 'report',
        endpoint: '/api/v1/reports',
        payload,
      });
      await refreshCounts();
      showToast('تعذر الاتصال بالخادم — حُفظ البلاغ في قائمة الانتظار للإرسال لاحقاً.', 'warning');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 p-0 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-sand-300 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-sand-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-ink-900 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 text-ochre-600" />
            <span>الإبلاغ عن {driver.name}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-sand-100 hover:bg-sand-200 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">سبب البلاغ</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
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
              تفاصيل إضافية (اختياري)
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="اكتب ما حدث بإيجاز لمساعدة الإدارة في التحقق..."
              className="masar-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">
              اسمك (اختياري — يُحفظ بسريّة ولا يظهر للعامة)
            </label>
            <input
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="اختياري"
              className="masar-input"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button type="submit" disabled={submitting} className="masar-btn-primary flex-1">
              {submitting ? 'جارٍ الإرسال...' : 'إرسال البلاغ'}
            </button>
            <button type="button" onClick={onClose} className="masar-btn-secondary">
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
