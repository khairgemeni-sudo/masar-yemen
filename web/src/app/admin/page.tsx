'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  FileLock2,
  GitMerge,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL, apiFetch, ApiError, type PublicFare } from '@/lib/api';
import { VEHICLE_TYPES, carrierBadgeClass } from '@/lib/constants';
import { normalizeYemenPhone } from '@/lib/phone';
import { PhoneCheckerInput } from '@/components/PhoneCheckerInput';
import { RouteBuilder, type RouteDraft } from '@/components/RouteBuilder';
import { useOffline } from '@/components/OfflineProvider';
import { FaresTab } from '@/components/admin/FaresTab';
import {
  ReportsAuditTab,
  type AdminAuditLog,
  type AdminReport,
} from '@/components/admin/ReportsAuditTab';
import { ReviewsTab, type AdminDriverReview } from '@/components/admin/ReviewsTab';
import {
  PrivateContactsTab,
  type PrivateContactItem,
} from '@/components/admin/PrivateContactsTab';

interface AdminUser {
  id: string;
  name: string;
  phone: string;
  role: 'admin' | 'moderator' | 'customer';
}

interface AdminStats {
  totalDrivers: number;
  adminVerifiedDrivers: number;
  suspendedDrivers: number;
  pendingSubmissions: number;
  openReports: number;
  privacyRequests: number;
  totalFares: number;
}

interface PrivateDoc {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

interface AdminSubmission {
  id: string;
  normalizedPhone: string;
  requestType: 'customer_add' | 'driver_verify' | 'update_suggestion';
  status: 'pending' | 'approved' | 'merged' | 'rejected';
  submitterName: string | null;
  submitterPhone: string | null;
  guarantor: string | null;
  docUrlsPrivate: PrivateDoc[] | null;
  rejectionReason: string | null;
  createdAt: string;
  payloadJson: {
    name?: string;
    carrier?: string;
    vehicleType?: string;
    vehicleModel?: string | null;
    plateNumber?: string | null;
    station?: string | null;
    notes?: string | null;
    requestedLevel?: number;
    routes?: Array<{ fromGov: string; toGov: string }>;
  };
  existingDriver: {
    id: string;
    name: string;
    status: string;
    routes: Array<{ fromGov: string; toGov: string }>;
  } | null;
}

interface AdminDriver {
  id: string;
  normalizedPhone: string;
  carrier: string;
  name: string;
  vehicleType: string;
  station: string | null;
  status: 'admin_verified' | 'reviewed_verified' | 'suspended';
  verifiedLevel: number;
  deletedAt: string | null;
  routes: Array<{ fromGov: string; toGov: string }>;
}

import { useAuth } from '@/components/AuthProvider';

export default function AdminDashboardPage() {
  const { showToast, syncNow } = useOffline();
  const { token, user, loading: authChecking, login, logout } = useAuth();

  // Login form state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Tabs & data state
  const [activeTab, setActiveTab] = useState<'queue' | 'drivers' | 'fares' | 'reviews' | 'private' | 'reports'>('queue');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [drivers, setDrivers] = useState<AdminDriver[]>([]);
  const [fares, setFares] = useState<PublicFare[]>([]);
  const [reviews, setReviews] = useState<AdminDriverReview[]>([]);
  const [privateContacts, setPrivateContacts] = useState<PrivateContactItem[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Reason dialog state for reject/block
  const [reasonsById, setReasonsById] = useState<Record<string, string>>({});

  // Quick admin add form
  const [qPhone, setQPhone] = useState('');
  const [qName, setQName] = useState('');
  const [qVehicle, setQVehicle] = useState<string>(VEHICLE_TYPES[1]);
  const [qModel, setQModel] = useState('');
  const [qStation, setQStation] = useState('');
  const [qLevel, setQLevel] = useState(2);
  const [qNotes, setQNotes] = useState('');
  const [qRoutes, setQRoutes] = useState<RouteDraft[]>([{ fromGov: 'تعز', toGov: 'عدن' }]);
  const [qBusy, setQBusy] = useState(false);

  const loadDashboard = useCallback(async (activeToken: string) => {
    setLoadingData(true);
    try {
      const [statsRes, subsRes, drvRes, faresRes, revRes, repRes, logRes] = await Promise.all([
        apiFetch<AdminStats>('/api/v1/admin/stats', { token: activeToken }),
        apiFetch<{ submissions: AdminSubmission[] }>('/api/v1/admin/submissions', { token: activeToken }),
        apiFetch<{ drivers: AdminDriver[] }>('/api/v1/admin/drivers', { token: activeToken }),
        apiFetch<{ fares: PublicFare[] }>('/api/v1/fares'),
        apiFetch<{ reviews: AdminDriverReview[] }>('/api/v1/admin/reviews', { token: activeToken }),
        apiFetch<{ reports: AdminReport[] }>('/api/v1/admin/reports', { token: activeToken }),
        apiFetch<{ logs: AdminAuditLog[] }>('/api/v1/admin/audit-logs?limit=80', { token: activeToken }),
      ]);
      setStats(statsRes);
      setSubmissions(subsRes.submissions);
      setDrivers(drvRes.drivers);
      setFares(faresRes.fares);
      setReviews(revRes.reviews);
      setReports(repRes.reports);
      setAuditLogs(logRes.logs);

      if (user?.role === 'admin') {
        const privRes = await apiFetch<{ contacts: PrivateContactItem[] }>(
          '/api/v1/admin/private-contacts',
          { token: activeToken }
        ).catch(() => ({ contacts: [] }));
        setPrivateContacts(privRes.contacts);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
      } else {
        showToast('تعذر تحميل بيانات لوحة الإدارة.', 'error');
      }
    } finally {
      setLoadingData(false);
    }
  }, [logout, showToast]);

  useEffect(() => {
    if (token && user && (user.role === 'admin' || user.role === 'moderator')) {
      void loadDashboard(token);
    }
  }, [token, user, loadDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const loggedIn = await login(loginPhone, loginPassword, true);
      if (loggedIn.role !== 'admin' && loggedIn.role !== 'moderator') {
        logout();
        setLoginError('هذا الحساب لا يملك صلاحية الوصول إلى لوحة الإدارة.');
        return;
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'فشل تسجيل الدخول');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    logout();
  };

  const handleDecision = async (
    subId: string,
    decision: 'approve_official' | 'approve_standard' | 'merge_with_existing' | 'reject' | 'block'
  ) => {
    if (!token) return;
    const rejectionReason = reasonsById[subId]?.trim();
    if (decision === 'reject' && !rejectionReason) {
      showToast('الرجاء كتابة سبب الرفض في الحقل قبل الضغط على رفض.', 'warning');
      return;
    }

    try {
      const res = await apiFetch<{ message: string }>(`/api/v1/admin/submissions/${subId}/decision`, {
        method: 'POST',
        token,
        body: JSON.stringify({ decision, rejectionReason }),
      });
      showToast(res.message, 'success');
      await loadDashboard(token);
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ القرار', 'error');
    }
  };

  const handleViewPrivateDoc = async (doc: PrivateDoc) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/files/${doc.fileId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('تعذر فك تشفير المرفق');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطأ أثناء فتح الملف', 'error');
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const norm = normalizeYemenPhone(qPhone);
    if (!norm.valid || !norm.normalized) {
      showToast(norm.error || 'رقم الهاتف غير صالح', 'error');
      return;
    }
    setQBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/v1/drivers', {
        method: 'POST',
        token,
        body: JSON.stringify({
          phone: norm.normalized,
          name: qName.trim(),
          vehicleType: qVehicle,
          vehicleModel: qModel.trim() || undefined,
          station: qStation.trim() || undefined,
          verifiedLevel: qLevel,
          notes: qNotes.trim() || undefined,
          routes: qRoutes,
        }),
      });
      showToast(res.message, 'success');
      setQPhone('');
      setQName('');
      setQModel('');
      setQStation('');
      setQNotes('');
      await loadDashboard(token);
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة الرقم', 'error');
    } finally {
      setQBusy(false);
    }
  };

  const handleToggleDriverSuspend = async (d: AdminDriver) => {
    if (!token) return;
    const nextStatus = d.status === 'suspended' ? 'admin_verified' : 'suspended';
    try {
      await apiFetch(`/api/v1/drivers/${d.id}`, {
        method: 'PUT',
        token,
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(nextStatus === 'suspended' ? 'تم حظر الرقم وإيقافه.' : 'تمت إعادة تفعيل الرقم.', 'success');
      await loadDashboard(token);
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث الحالة', 'error');
    }
  };

  const handleSoftDeleteDriver = async (id: string) => {
    if (!token) return;
    try {
      await apiFetch(`/api/v1/drivers/${id}`, { method: 'DELETE', token });
      showToast('تم حذف الرقم من الدليل العام.', 'info');
      await loadDashboard(token);
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error');
    }
  };

  if (authChecking) {
    return (
      <div className="masar-card p-10 text-center text-sm text-ink-500">
        جارٍ التحقق من جلسة الإدارة...
      </div>
    );
  }

  if (!token || !user || (user.role !== 'admin' && user.role !== 'moderator')) {
    return (
      <div className="max-w-md mx-auto py-8">
        <form onSubmit={handleLogin} className="masar-card p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-tealbrand-600 text-white mx-auto flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-ink-900">دخول لوحة الإدارة والمراجعة</h1>
            <p className="text-xs text-ink-500">
              مخصصة للمشرفين المخوّلين لمراجعة الأرقام، طلبات التوثيق، والتسعيرة.
            </p>
          </div>

          {loginError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 font-semibold">
              {loginError}
            </div>
          )}

          <div>
            <label htmlFor="admin-login-phone" className="block text-xs font-semibold text-ink-700 mb-1.5">
              رقم هاتف المشرف
            </label>
            <input
              id="admin-login-phone"
              type="tel"
              dir="ltr"
              required
              value={loginPhone}
              onChange={(e) => setLoginPhone(e.target.value)}
              placeholder="770000001"
              className="masar-input text-left tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="admin-login-password" className="block text-xs font-semibold text-ink-700 mb-1.5">
              كلمة المرور
            </label>
            <input
              id="admin-login-password"
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••••••"
              className="masar-input"
            />
          </div>

          <button id="admin-login-submit" type="submit" disabled={loginBusy} className="masar-btn-primary w-full py-3">
            {loginBusy ? 'جارٍ الدخول...' : 'تسجيل الدخول'}
          </button>

          <p className="text-[11px] text-center text-ink-400">
            حساب التجربة المحلي بعد الـ Seed: <span dir="ltr" className="font-mono">770000001</span>
          </p>
        </form>
      </div>
    );
  }

  const pendingList = submissions.filter((s) => s.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">لوحة تحكم الإدارة والمراجعة</h1>
          <p className="text-sm text-ink-500">
            مرحباً <strong>{user.name}</strong> ({user.role === 'admin' ? 'مدير النظام' : 'مشرف مراجعة'})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard(token)}
            disabled={loadingData}
            className="masar-btn-secondary py-2"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            تحديث
          </button>
          <button type="button" onClick={handleLogout} className="masar-btn-secondary py-2 text-red-700">
            <LogOut className="w-4 h-4" />
            خروج
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      {stats && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'الأرقام النشطة', value: stats.totalDrivers, tone: 'text-tealbrand-700' },
            { label: 'موثق من الإدارة', value: stats.adminVerifiedDrivers, tone: 'text-emerald-700' },
            { label: 'بانتظار المراجعة', value: stats.pendingSubmissions, tone: 'text-ochre-700' },
            { label: 'بلاغات مفتوحة', value: stats.openReports, tone: 'text-red-700' },
            { label: 'طلبات خصوصية', value: stats.privacyRequests, tone: 'text-ink-900' },
            { label: 'خطوط التسعيرة', value: stats.totalFares, tone: 'text-tealbrand-700' },
          ].map((k) => (
            <div key={k.label} className="masar-card p-3.5 text-center">
              <div className={`text-2xl font-bold tabular-nums ${k.tone}`}>{k.value}</div>
              <div className="text-[11px] font-semibold text-ink-500 mt-0.5">{k.label}</div>
            </div>
          ))}
        </section>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-sand-300 pb-3">
        {(
          [
            { id: 'queue', label: `قائمة المراجعة (${pendingList.length})` },
            { id: 'drivers', label: `الإضافة السريعة والسائقين (${drivers.length})` },
            { id: 'fares', label: `إدارة التسعيرة (${fares.length})` },
            { id: 'reviews', label: `تقييمات السائقين (${reviews.filter((r) => r.status === 'pending').length})` },
            ...(user.role === 'admin'
              ? [{ id: 'private' as const, label: `الدليل الخاص السري (${privateContacts.length})` }]
              : []),
            { id: 'reports', label: `البلاغات والسجل والنسخ` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab.id
                ? 'bg-tealbrand-600 text-white shadow-sm'
                : 'bg-white border border-sand-300 text-ink-700 hover:bg-sand-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MODERATION QUEUE */}
      {activeTab === 'queue' && (
        <section className="space-y-4">
          {pendingList.length === 0 ? (
            <div className="masar-card p-10 text-center text-sm text-ink-500">
              لا توجد طلبات معلقة حالياً — جميع الطلبات تمت مراجعتها.
            </div>
          ) : (
            pendingList.map((sub) => (
              <article key={sub.id} className="masar-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                          sub.requestType === 'driver_verify'
                            ? 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200'
                            : sub.requestType === 'update_suggestion'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-ochre-50 text-ochre-700 border-ochre-200'
                        }`}
                      >
                        {sub.requestType === 'driver_verify'
                          ? `طلب توثيق سائق (مستوى ${sub.payloadJson.requestedLevel || 2})`
                          : sub.requestType === 'update_suggestion'
                            ? 'اقتراح تحديث / خط إضافي'
                            : 'إضافة رقم من زبون'}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono text-sm font-bold text-ink-900 tabular-nums"
                      >
                        {sub.normalizedPhone}
                      </span>
                      {sub.payloadJson.carrier && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${carrierBadgeClass(sub.payloadJson.carrier)}`}
                        >
                          {sub.payloadJson.carrier}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-ink-900">
                      {sub.payloadJson.name || 'بدون اسم'} — {sub.payloadJson.vehicleType}
                    </h2>
                  </div>

                  <span className="text-xs text-ink-500 tabular-nums">
                    {new Date(sub.createdAt).toLocaleString('ar-YE')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-sand-100 rounded-xl p-3.5 border border-sand-200">
                  <div className="space-y-1">
                    <p>
                      <strong>الفرزة:</strong> {sub.payloadJson.station || '—'}
                    </p>
                    <p>
                      <strong>الموديل:</strong> {sub.payloadJson.vehicleModel || '—'}
                    </p>
                    <p>
                      <strong>رقم اللوحة (خاص):</strong> {sub.payloadJson.plateNumber || '—'}
                    </p>
                    <p>
                      <strong>الخطوط المقترحة:</strong>{' '}
                      {(sub.payloadJson.routes || [])
                        .map((r) => `${r.fromGov} ← ${r.toGov}`)
                        .join(' | ') || '—'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p>
                      <strong>المُضيف (خاص):</strong> {sub.submitterName || '—'}{' '}
                      {sub.submitterPhone ? `(${sub.submitterPhone})` : ''}
                    </p>
                    <p>
                      <strong>الضمين (خاص):</strong> {sub.guarantor || '—'}
                    </p>
                    <p>
                      <strong>ملاحظات:</strong> {sub.payloadJson.notes || '—'}
                    </p>
                    {sub.existingDriver && (
                      <p className="text-blue-800 font-semibold">
                        سجل موجود للمقارنة/الدمج: {sub.existingDriver.name} (
                        {sub.existingDriver.routes.map((r) => `${r.fromGov}←${r.toGov}`).join('، ')})
                      </p>
                    )}
                  </div>
                </div>

                {Array.isArray(sub.docUrlsPrivate) && sub.docUrlsPrivate.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-700">
                      <FileLock2 className="w-4 h-4" />
                      المرفقات المشفّرة:
                    </span>
                    {sub.docUrlsPrivate.map((doc) => (
                      <button
                        key={doc.fileId}
                        type="button"
                        onClick={() => void handleViewPrivateDoc(doc)}
                        className="rounded-lg border border-tealbrand-200 bg-tealbrand-50 hover:bg-tealbrand-100 px-3 py-1 text-xs font-semibold text-tealbrand-800"
                      >
                        عرض {doc.originalName}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2 border-t border-sand-200">
                  <input
                    type="text"
                    value={reasonsById[sub.id] || ''}
                    onChange={(e) =>
                      setReasonsById((prev) => ({ ...prev, [sub.id]: e.target.value }))
                    }
                    placeholder="سبب الرفض أو الحظر (مطلوب عند الرفض)..."
                    className="masar-input text-xs py-2"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDecision(sub.id, 'approve_official')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-tealbrand-600 hover:bg-tealbrand-700 text-white px-3.5 py-2 text-xs font-semibold"
                    >
                      <BadgeCheck className="w-4 h-4" />
                      قبول وتوثيق من الإدارة
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(sub.id, 'approve_standard')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      قبول عادي
                    </button>
                    {sub.existingDriver && (
                      <button
                        type="button"
                        onClick={() => void handleDecision(sub.id, 'merge_with_existing')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-semibold"
                      >
                        <GitMerge className="w-4 h-4" />
                        دمج مع سجل موجود
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDecision(sub.id, 'reject')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 px-3.5 py-2 text-xs font-semibold"
                    >
                      <XCircle className="w-4 h-4" />
                      رفض مع سبب
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(sub.id, 'block')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ink-900 hover:bg-black text-white px-3.5 py-2 text-xs font-semibold"
                    >
                      <Ban className="w-4 h-4" />
                      حظر الرقم
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 2: QUICK ADD & DRIVERS */}
      {activeTab === 'drivers' && (
        <div className="space-y-6">
          {user.role === 'admin' && (
            <form onSubmit={handleQuickAdd} className="masar-card p-5 space-y-4">
              <h2 className="text-base font-bold text-ink-900 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-tealbrand-700" />
                إضافة سريعة للمشرف (نشر فوري كـ «موثق من الإدارة»)
              </h2>

              <PhoneCheckerInput id="admin-quick-phone" value={qPhone} onChange={setQPhone} />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={qName}
                  onChange={(e) => setQName(e.target.value)}
                  placeholder="الاسم أو المكتب"
                  className="masar-input"
                />
                <select
                  value={qVehicle}
                  onChange={(e) => setQVehicle(e.target.value)}
                  className="masar-input"
                >
                  {VEHICLE_TYPES.map((vt) => (
                    <option key={vt} value={vt}>
                      {vt}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={qModel}
                  onChange={(e) => setQModel(e.target.value)}
                  placeholder="الموديل (اختياري)"
                  className="masar-input"
                />
                <select
                  value={qLevel}
                  onChange={(e) => setQLevel(Number(e.target.value))}
                  className="masar-input"
                >
                  <option value={1}>مستوى 1 — رقم موثق</option>
                  <option value={2}>مستوى 2 — سائق موثق</option>
                  <option value={3}>مستوى 3 — مكتب معتمد</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={qStation}
                  onChange={(e) => setQStation(e.target.value)}
                  placeholder="الفرزة / نقطة الانطلاق"
                  className="masar-input"
                />
                <input
                  type="text"
                  value={qNotes}
                  onChange={(e) => setQNotes(e.target.value)}
                  placeholder="ملاحظات عامة للركاب"
                  className="masar-input"
                />
              </div>

              <RouteBuilder routes={qRoutes} onChange={setQRoutes} />

              <button type="submit" disabled={qBusy} className="masar-btn-primary">
                <BadgeCheck className="w-4 h-4" />
                {qBusy ? 'جارٍ النشر...' : 'نشر فوري بشارة موثق من الإدارة'}
              </button>
            </form>
          )}

          <div className="masar-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-sand-100 border-b border-sand-300 font-bold text-ink-700">
                  <tr>
                    <th className="py-3 px-4">السائق / المكتب</th>
                    <th className="py-3 px-3">الرقم</th>
                    <th className="py-3 px-3">الحالة</th>
                    <th className="py-3 px-3">الخطوط</th>
                    <th className="py-3 px-4">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {drivers.map((d) => (
                    <tr key={d.id} className="hover:bg-sand-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-ink-900">{d.name}</div>
                        <div className="text-[11px] text-ink-500">{d.vehicleType}</div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums" dir="ltr">
                        {d.normalizedPhone}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            d.status === 'admin_verified'
                              ? 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200'
                              : d.status === 'suspended'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-sand-100 text-ink-700 border-sand-300'
                          }`}
                        >
                          {d.status === 'admin_verified'
                            ? `موثق إدارة (م${d.verifiedLevel})`
                            : d.status === 'suspended'
                              ? 'محظور'
                              : `مراجعة (م${d.verifiedLevel})`}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-ink-600">
                        {d.routes.map((r) => `${r.fromGov}←${r.toGov}`).join('، ')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {user.role === 'admin' && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleToggleDriverSuspend(d)}
                              className="rounded-lg border border-sand-300 px-2.5 py-1 hover:bg-sand-100 font-semibold"
                            >
                              {d.status === 'suspended' ? 'إلغاء الحظر' : 'حظر'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSoftDeleteDriver(d.id)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                              title="حذف ناعم"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FARES */}
      {activeTab === 'fares' && (
        <FaresTab token={token} fares={fares} onRefresh={() => loadDashboard(token)} />
      )}

      {/* TAB 4: VERIFIED DRIVER REVIEWS */}
      {activeTab === 'reviews' && (
        <ReviewsTab token={token} reviews={reviews} onRefresh={() => loadDashboard(token)} />
      )}

      {/* TAB 5: ADMIN-ONLY PRIVATE CONFIDENTIAL CONTACTS */}
      {activeTab === 'private' && user.role === 'admin' && (
        <PrivateContactsTab
          token={token}
          contacts={privateContacts}
          onRefresh={() => loadDashboard(token)}
        />
      )}

      {/* TAB 6: REPORTS, PRIVACY, AUDIT LOGS, EXPORT/IMPORT */}
      {activeTab === 'reports' && (
        <ReportsAuditTab
          token={token}
          role={user.role}
          reports={reports}
          auditLogs={auditLogs}
          onRefresh={() => loadDashboard(token)}
        />
      )}
    </div>
  );
}
