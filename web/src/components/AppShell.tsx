'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookUser,
  Calculator,
  Download,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Lock,
  Wifi,
  WifiOff,
  SlidersHorizontal,
  Send,
  LogIn,
  UserPlus,
  LogOut,
  Moon,
  Sun,
  Car,
} from 'lucide-react';
import { useOffline } from './OfflineProvider';
import { useAuth } from './AuthProvider';
import { useTheme } from './ThemeProvider';

const NAV_ITEMS = [
  { href: '/', label: 'الدليل', icon: BookUser },
  { href: '/rides', label: 'المشاوير', icon: Car },
  { href: '/add', label: 'إضافة رقم', icon: PlusCircle },
  { href: '/verify', label: 'توثيق', icon: ShieldCheck },
  { href: '/fares', label: 'التسعيرة', icon: Calculator },
  { href: '/privacy', label: 'الخصوصية', icon: Lock },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isOnline, isSyncing, driversCount, outboxCount, syncNow, canInstall, triggerInstall } =
    useOffline();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Render full-bleed soft-neumorphic canvas for Login and Register pages
  if (pathname === '/login' || pathname === '/register') {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-sand-100 dark:bg-[#0B1226] transition-colors">
      {/* Offline-First Top Status Bar */}
      <div
        className={`text-xs font-medium transition-colors ${
          isOnline
            ? 'bg-gradient-to-l from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-blue-50'
            : 'bg-ochre-700 text-white'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 py-1.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 shrink-0">
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? 'متصل' : 'بدون نت (وضع محلي)'}
            </span>
            <span className="opacity-40">|</span>
            <span className="truncate tabular-nums">
              {driversCount > 0 ? `${driversCount} رقم محفوظ محلياً` : 'جاهز للمزامنة'}
            </span>
            {outboxCount > 0 && (
              <>
                <span className="opacity-40 hidden sm:inline">|</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 tabular-nums">
                  <Send className="w-3 h-3" />
                  {outboxCount} بانتظار الإرسال
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canInstall && (
              <button
                type="button"
                onClick={triggerInstall}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 transition"
              >
                <Download className="w-3 h-3" />
                <span className="hidden sm:inline">تثبيت التطبيق</span>
              </button>
            )}
            <button
              type="button"
              id="btn-manual-sync"
              onClick={() => void syncNow(false)}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'جارٍ التحديث' : 'مزامنة'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 bg-[#EBF0FA]/90 dark:bg-[#0B1226]/90 backdrop-blur-md border-b border-white/70 dark:border-blue-900/40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <div className="neu-icon-btn w-10 h-10 p-1.5 group-hover:scale-[1.03] transition">
              <img src="/icon.svg" alt="شعار مسار اليمن" className="w-full h-full object-contain" />
            </div>
            <div className="leading-tight">
              <div className="text-base font-extrabold text-ink-900 dark:text-white tracking-tight">
                مسار اليمن
              </div>
              <div className="text-[11px] text-ink-500 dark:text-blue-200/70">دليل النقل والسفر الموثق</div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-semibold transition ${
                    active
                      ? 'bg-tealbrand-600 text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.5)]'
                      : 'text-ink-700 dark:text-blue-100 hover:bg-white/70 dark:hover:bg-blue-950/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Auth & Theme Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="header-theme-toggle"
              onClick={toggleTheme}
              aria-label="تبديل الوضع الليلي"
              className="neu-icon-btn w-9 h-9 text-ink-900 dark:text-amber-300"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {user ? (
              <>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white/80 dark:bg-blue-950/70 text-ink-900 dark:text-blue-100 border border-white/90 dark:border-blue-800/40">
                  {user.name}
                </span>
                {(user.role === 'admin' || user.role === 'moderator') && (
                  <Link
                    href="/admin"
                    id="nav-admin-link"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold transition ${
                      pathname === '/admin'
                        ? 'neu-btn-primary py-2 px-3.5'
                        : 'neu-btn-secondary py-2 px-3.5'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>الإدارة</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={logout}
                  aria-label="تسجيل الخروج"
                  className="neu-icon-btn w-9 h-9 text-red-600 dark:text-red-400"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  id="nav-login-link"
                  className="neu-btn-secondary py-2 px-3.5 text-xs font-bold"
                >
                  <LogIn className="w-3.5 h-3.5 text-tealbrand-600" />
                  <span>دخول</span>
                </Link>
                <Link
                  href="/register"
                  id="nav-register-link"
                  className="neu-btn-primary py-2 px-3.5 text-xs font-bold hidden sm:inline-flex"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>تسجيل جديد</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 pb-24 lg:pb-10">
        {children}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden lg:block border-t border-white/70 dark:border-blue-900/40 bg-white/50 dark:bg-[#0D1630]/70">
        <div className="max-w-6xl mx-auto px-4 py-5 flex items-center justify-between text-xs text-ink-500 dark:text-blue-200/70">
          <p>مسار اليمن — منصة مجتمعية موثقة لخدمة المسافرين بين المحافظات اليمنية (تعمل بدون إنترنت).</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-tealbrand-600 font-semibold">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="hover:text-tealbrand-600 font-semibold">
              تسجيل جديد
            </Link>
            <Link href="/privacy" className="hover:text-tealbrand-600 font-semibold">
              الخصوصية وطلب حذف الرقم
            </Link>
            <Link href="/admin" className="hover:text-tealbrand-600 font-semibold">
              لوحة الإدارة
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="التنقل الرئيسي"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#F4F7FE]/95 dark:bg-[#0F1936]/95 backdrop-blur-md border-t border-white/80 dark:border-blue-900/50 px-1 py-1.5 grid grid-cols-6 shadow-[0_-4px_18px_rgba(37,99,235,0.08)]"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[11px] font-bold transition ${
                active
                  ? 'text-tealbrand-600 dark:text-blue-400 bg-white/90 dark:bg-blue-950/80 shadow-sm'
                  : 'text-ink-500 dark:text-blue-200/60 hover:text-ink-900'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
