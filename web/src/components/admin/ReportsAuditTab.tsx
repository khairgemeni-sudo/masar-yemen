'use client';

import React, { useState } from 'react';
import { Download, Upload, ShieldAlert, History } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useOffline } from '@/components/OfflineProvider';

export interface AdminReport {
  id: string;
  normalizedPhone: string | null;
  kind: 'complaint' | 'privacy_removal' | 'privacy_edit';
  reason: string;
  details: string | null;
  reporterName: string | null;
  reporterPhone: string | null;
  status: 'open' | 'in_review' | 'resolved' | 'dismissed';
  createdAt: string;
  driver: { id: string; name: string; normalizedPhone: string; status: string } | null;
}

export interface AdminAuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorRole: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { name: string; phone: string } | null;
}

interface ReportsAuditTabProps {
  token: string;
  role: string;
  reports: AdminReport[];
  auditLogs: AdminAuditLog[];
  onRefresh: () => Promise<void>;
}

export function ReportsAuditTab({
  token,
  role,
  reports,
  auditLogs,
  onRefresh,
}: ReportsAuditTabProps) {
  const { showToast, syncNow } = useOffline();
  const [importing, setImporting] = useState(false);

  const handleReportAction = async (
    id: string,
    status: 'resolved' | 'dismissed',
    applyAction: 'none' | 'suspend_driver' | 'soft_delete_driver' = 'none'
  ) => {
    try {
      await apiFetch(`/api/v1/admin/reports/${id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status, applyAction }),
      });
      showToast('تم تحديث حالة البلاغ وتنفيذ الإجراء.', 'success');
      await onRefresh();
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث البلاغ', 'error');
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/v1/admin/export', { token });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `masar-yemen-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('تم تصدير النسخة الاحتياطية بصيغة JSON.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر التصدير', 'error');
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await apiFetch<{ message: string; importedDrivers: number; importedFares: number }>(
        '/api/v1/admin/import',
        {
          method: 'POST',
          token,
          body: JSON.stringify(parsed),
        }
      );
      showToast(
        `${res.message} (${res.importedDrivers} سائق، ${res.importedFares} تسعيرة).`,
        'success'
      );
      await onRefresh();
      await syncNow(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ملف JSON غير صالح', 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Backup Export/Import */}
      {role === 'admin' && (
        <section className="masar-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-ink-900">تصدير واستيراد قاعدة البيانات (JSON)</h2>
            <p className="text-xs text-ink-500 mt-0.5">
              نسخة احتياطية كاملة للأرقام والخطوط والتسعيرة مع منع التكرار التلقائي عند الاستيراد.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void handleExportJson()} className="masar-btn-secondary">
              <Download className="w-4 h-4" />
              تصدير JSON
            </button>
            <label className="masar-btn-primary cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{importing ? 'جارٍ الاستيراد...' : 'استيراد JSON'}</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportJson(e)}
                className="sr-only"
              />
            </label>
          </div>
        </section>
      )}

      {/* Reports & Privacy Requests */}
      <section className="masar-card p-5 space-y-4">
        <div className="flex items-center gap-2 text-ink-900 font-bold text-base">
          <ShieldAlert className="w-5 h-5 text-ochre-600" />
          <h2>البلاغات وطلبات الخصوصية ({reports.length})</h2>
        </div>

        {reports.length === 0 ? (
          <p className="text-sm text-ink-500">لا توجد بلاغات أو طلبات خصوصية حالياً.</p>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-sand-300 bg-sand-50 p-4 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold border ${
                        r.kind === 'privacy_removal'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : r.kind === 'privacy_edit'
                            ? 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200'
                            : 'bg-ochre-50 text-ochre-800 border-ochre-200'
                      }`}
                    >
                      {r.kind === 'privacy_removal'
                        ? 'طلب حذف رقم'
                        : r.kind === 'privacy_edit'
                          ? 'طلب تعديل بيانات'
                          : 'بلاغ مخالفة'}
                    </span>
                    <span className="font-bold text-ink-900">{r.reason}</span>
                    {r.normalizedPhone && (
                      <span dir="ltr" className="font-mono text-ink-700">
                        {r.normalizedPhone}
                      </span>
                    )}
                  </div>
                  <span className="text-ink-500 tabular-nums">
                    {r.status} • {new Date(r.createdAt).toLocaleString('ar-YE')}
                  </span>
                </div>

                {r.details && <p className="text-ink-700">{r.details}</p>}
                {r.driver && (
                  <p className="text-ink-500">
                    السائق المرتبط: <strong>{r.driver.name}</strong> ({r.driver.status})
                  </p>
                )}

                {r.status === 'open' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleReportAction(r.id, 'resolved', 'none')}
                      className="rounded-lg bg-tealbrand-600 text-white px-3 py-1.5 font-semibold hover:bg-tealbrand-700"
                    >
                      إغلاق كـ مُعالج
                    </button>
                    {r.driver && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReportAction(r.id, 'resolved', 'suspend_driver')}
                          className="rounded-lg bg-ochre-600 text-white px-3 py-1.5 font-semibold hover:bg-ochre-700"
                        >
                          حظر السائق وإغلاق
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReportAction(r.id, 'resolved', 'soft_delete_driver')}
                          className="rounded-lg bg-red-600 text-white px-3 py-1.5 font-semibold hover:bg-red-700"
                        >
                          حذف الرقم من الدليل
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleReportAction(r.id, 'dismissed', 'none')}
                      className="rounded-lg border border-sand-300 bg-white px-3 py-1.5 font-semibold hover:bg-sand-100"
                    >
                      تجاهل
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Audit Logs */}
      <section className="masar-card overflow-hidden">
        <div className="px-5 py-4 border-b border-sand-200 flex items-center gap-2 font-bold text-ink-900 text-base">
          <History className="w-5 h-5 text-tealbrand-700" />
          <h2>سجل العمليات والمراجعة (Audit Logs)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-sand-100 border-b border-sand-300 font-bold text-ink-700">
              <tr>
                <th className="py-3 px-4">الوقت</th>
                <th className="py-3 px-3">الإجراء</th>
                <th className="py-3 px-3">المنفّذ</th>
                <th className="py-3 px-3">الكيان</th>
                <th className="py-3 px-4">تفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-sand-50">
                  <td className="py-2.5 px-4 text-ink-500 tabular-nums whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('ar-YE')}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-tealbrand-700">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-3">
                    {log.actor ? `${log.actor.name} (${log.actorRole})` : log.actorRole || 'النظام'}
                  </td>
                  <td className="py-2.5 px-3 text-ink-600">{log.entityType}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-ink-500 max-w-xs truncate">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
