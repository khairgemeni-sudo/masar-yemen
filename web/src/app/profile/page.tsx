'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  Car,
  ChevronLeft,
  Heart,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Truck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '@/components/AuthProvider';
import { useTheme } from '@/components/ThemeProvider';
import { useOffline } from '@/components/OfflineProvider';
import { getLocalDb } from '@/lib/offline/db';

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { driversCount, isSyncing, syncNow, showToast } = useOffline();
  const [showSettings, setShowSettings] = useState(false);

  const favCount = useLiveQuery(async () => {
    const db = getLocalDb();
    if (!db) return 0;
    return db.favorites.count();
  }, []);

  const roleLabel =
    user?.role === 'admin'
      ? 'مدير النظام'
      : user?.role === 'moderator'
        ? 'مشرف مراجعة'
        : 'مستخدم عادي';

  return (
    <div className="max-w-lg mx-auto space-y-6 pb-8">
      {/* Top Bar matching Profile Reference Image */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-ink-900 dark:text-white">الملف الشخصي</h1>
        <button
          type="button"
          id="btn-open-settings"
          onClick={() => setShowSettings((v) => !v)}
          aria-label="الإعدادات"
          className="neu-icon-btn w-11 h-11 text-ink-900 dark:text-blue-100"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Avatar + Name + Rank Card */}
      <section className="flex flex-col items-center text-center space-y-3">
        <div className="neu-logo-tile w-28 h-28 rounded-full flex items-center justify-center p-2">
          <div className="w-full h-full rounded-full bg-gradient-to-br from-[#1E7BFF] to-[#3B49DF] flex items-center justify-center text-white text-3xl font-extrabold shadow-inner">
            {user ? user.name.slice(0, 1) : <User className="w-10 h-10" />}
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold text-ink-900 dark:text-white">
            {user ? user.name : 'زائر مسار اليمن'}
          </h2>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-tealbrand-50 dark:bg-blue-950 border border-tealbrand-200 dark:border-blue-800 px-3 py-0.5 text-xs font-bold text-tealbrand-700 dark:text-blue-300">
            <BadgeCheck className="w-3.5 h-3.5" />
            <span>{user ? roleLabel : 'تصفح بدون تسجيل'}</span>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="neu-btn-secondary py-2 px-5 text-xs font-bold"
          >
            إعدادات الحساب والمظهر
          </button>
        ) : (
          <div className="flex items-center gap-2.5 pt-1">
            <Link href="/login" className="neu-btn-primary py-2.5 px-6 text-xs">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="neu-btn-secondary py-2.5 px-6 text-xs">
              إنشاء حساب
            </Link>
          </div>
        )}
      </section>

      {/* 2-Column Neumorphic Stats Card matching Reference Image */}
      <section className="masar-card p-5 grid grid-cols-2 divide-x divide-x-reverse divide-sand-300 dark:divide-blue-900/60">
        <div className="flex flex-col items-center gap-1 px-3">
          <div className="flex items-center gap-1.5 text-2xl font-extrabold text-ink-900 dark:text-white tabular-nums">
            <Heart className="w-5 h-5 text-rose-500" />
            <span>{favCount ?? 0}</span>
          </div>
          <span className="text-xs font-semibold text-ink-500 dark:text-blue-200/70">المحفوظة بالمفضلة</span>
        </div>

        <div className="flex flex-col items-center gap-1 px-3">
          <div className="flex items-center gap-1.5 text-2xl font-extrabold text-ink-900 dark:text-white tabular-nums">
            <ShieldCheck className="w-5 h-5 text-tealbrand-600" />
            <span>{driversCount}</span>
          </div>
          <span className="text-xs font-semibold text-ink-500 dark:text-blue-200/70">أرقام متاحة أوفلاين</span>
        </div>
      </section>

      {/* Upgrade to Verified Guide / Station Rep Card */}
      <section className="masar-card p-5 space-y-3 border-tealbrand-200">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1E7BFF] to-[#3B49DF] text-white flex items-center justify-center shrink-0 shadow-md">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-ink-900 dark:text-white">
              هل ترغب بالنشر كـ «دليل» أو «مندوب فرزة»؟
            </h3>
            <p className="text-xs text-ink-500 dark:text-blue-200/70">
              المستخدم العادي (بما في ذلك دخول جوجل) يطلب ويُقيّم ويُبلّغ فوراً، أما النشر أو إضافة
              نفسك فيتطلب توثيق ملفك الشخصي.
            </p>
          </div>
        </div>
        <Link href="/verify" className="neu-btn-primary w-full py-2.5 text-xs">
          تقديم طلب توثيق رتبة (دليل / مندوب فرزة / سائق)
        </Link>
      </section>

      {/* Quick Activity / Sections List matching Reference Image */}
      <section className="space-y-3">
        <h3 className="text-sm font-extrabold text-ink-900 dark:text-white px-1">الأقسام والنشاط</h3>

        <Link
          href="/rides"
          className="masar-card p-4 flex items-center justify-between gap-3 hover:border-tealbrand-300 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1E7BFF] to-[#2563EB] text-white flex items-center justify-center shadow-md">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-ink-900 dark:text-white">
                المشاوير الخاصة وتوصيلات الباصات
              </div>
              <div className="text-xs text-ink-500 dark:text-blue-200/70">
                من شارع إلى شارع • ذهاب وعودة
              </div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-ink-400" />
        </Link>

        <Link
          href="/cargo"
          className="masar-card p-4 flex items-center justify-between gap-3 hover:border-tealbrand-300 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#3B49DF] text-white flex items-center justify-center shadow-md">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-ink-900 dark:text-white">
                النقل والطلبات والحمولات
              </div>
              <div className="text-xs text-ink-500 dark:text-blue-200/70">
                حمولات خفيفة • متوسطة • ثقيلة
              </div>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-ink-400" />
        </Link>

        {user && (user.role === 'admin' || user.role === 'moderator') && (
          <Link
            href="/admin"
            className="masar-card p-4 flex items-center justify-between gap-3 hover:border-tealbrand-300 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-ink-900 text-white flex items-center justify-center shadow-md">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-ink-900 dark:text-white">
                  لوحة تحكم الإدارة والمراجعة
                </div>
                <div className="text-xs text-ink-500 dark:text-blue-200/70">
                  إدارة السائقين، التقييمات، والدليل الخاص السري
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-ink-400" />
          </Link>
        )}
      </section>

      {/* Settings Drawer / Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 p-0 sm:p-4 backdrop-blur-[1px]"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full sm:max-w-md masar-card rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-ink-900 dark:text-white">الإعدادات</h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="neu-icon-btn w-8 h-8"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full masar-card p-3.5 flex items-center justify-between font-bold"
              >
                <span className="inline-flex items-center gap-2">
                  {theme === 'light' ? <Moon className="w-4 h-4 text-tealbrand-600" /> : <Sun className="w-4 h-4 text-amber-400" />}
                  المظهر: {theme === 'light' ? 'الوضع النهاري' : 'الوضع الليلي'}
                </span>
                <span className="text-xs text-tealbrand-600">تبديل</span>
              </button>

              <button
                type="button"
                onClick={() => void syncNow(true)}
                disabled={isSyncing}
                className="w-full masar-card p-3.5 flex items-center justify-between font-bold"
              >
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className={`w-4 h-4 text-tealbrand-600 ${isSyncing ? 'animate-spin' : ''}`} />
                  تحديث البيانات الأوفلاين بالكامل
                </span>
                <span className="text-xs text-tealbrand-600">{isSyncing ? 'جارٍ...' : 'مزامنة'}</span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setShowSettings(false);
                    showToast('تم تسجيل الخروج بنجاح.', 'info');
                    router.push('/');
                  }}
                  className="w-full rounded-2xl border border-red-200 bg-red-50 text-red-700 p-3.5 flex items-center justify-center gap-2 font-bold"
                >
                  <LogOut className="w-4 h-4" />
                  تسجيل الخروج
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
