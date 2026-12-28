'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, Lock, Moon, Phone, Sun, User, ChevronRight } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useTheme } from '@/components/ThemeProvider';
import { useOffline } from '@/components/OfflineProvider';
import { normalizeYemenPhone } from '@/lib/phone';
import { carrierBadgeClass } from '@/lib/constants';

export default function RegisterPage() {
  const router = useRouter();
  const { register, loginWithGoogle } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useOffline();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const norm = phone.trim() ? normalizeYemenPhone(phone) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('الرجاء إدخال الاسم الكامل (حرفان على الأقل)');
      return;
    }

    if (!norm?.valid || !norm.normalized) {
      setError(norm?.error || 'الرجاء إدخال رقم هاتف يمني صحيح');
      return;
    }

    if (password.length < 8) {
      setError('كلمة المرور يجب أن لا تقل عن 8 أحرف');
      return;
    }

    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين');
      return;
    }

    setBusy(true);
    try {
      const user = await register(name.trim(), norm.normalized, password);
      showToast(`تم إنشاء حسابك بنجاح، أهلاً بك يا ${user.name}!`, 'success');
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden px-4 py-6 bg-[#EBF0FA] dark:bg-[#0B1226] transition-colors">
      {/* Decorative 3D Floating Orbs matching reference design */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -right-24 w-72 h-72 rounded-full bg-gradient-to-br from-blue-300/45 via-blue-500/20 to-transparent blur-[1px] border border-white/60 dark:from-blue-600/25 dark:border-blue-400/15 shadow-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-36 -left-16 w-36 h-36 rounded-full bg-gradient-to-br from-white/80 via-blue-200/60 to-blue-400/35 dark:from-blue-800/40 dark:to-blue-950/30 shadow-[10px_14px_30px_rgba(120,150,210,0.35)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-28 -left-24 w-72 h-72 rounded-full bg-gradient-to-tr from-blue-400/30 via-blue-200/30 to-white/60 dark:from-blue-700/20 dark:to-transparent border border-white/50 dark:border-blue-400/10"
      />

      {/* Top Bar */}
      <div className="relative z-10 max-w-md w-full mx-auto flex items-center justify-between">
        <Link
          href="/"
          className="neu-icon-btn h-11 px-3.5 gap-1.5 text-xs font-bold text-ink-700 dark:text-blue-100"
        >
          <ChevronRight className="w-4 h-4" />
          <span>الدليل</span>
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="تبديل الوضع الليلي والنهاري"
          className="neu-icon-btn w-11 h-11 text-ink-900 dark:text-amber-300"
        >
          {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
        </button>
      </div>

      {/* Centered Registration Form */}
      <main className="relative z-10 max-w-md w-full mx-auto my-auto py-6 flex flex-col items-center">
        <div className="neu-logo-tile w-24 h-24 flex items-center justify-center p-3.5 mb-5">
          <img src="/icon.svg" alt="مسار اليمن" className="w-full h-full object-contain drop-shadow-md" />
        </div>

        <h1 className="text-3xl font-extrabold text-ink-900 dark:text-white tracking-tight text-center">
          تسجيل جديد
        </h1>
        <p className="text-sm text-ink-500 dark:text-blue-200/75 mt-1.5 text-center">
          أنشئ حسابك في منصة مسار اليمن خلال ثوانٍ
        </p>

        <form onSubmit={handleSubmit} className="w-full mt-7 space-y-3.5">
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50/90 dark:bg-red-950/60 dark:border-red-800/60 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-200 text-center">
              {error}
            </div>
          )}

          {/* Full Name */}
          <div className="relative">
            <User className="w-5 h-5 text-ink-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="الاسم الكامل"
              className="neu-input pr-12"
            />
          </div>

          {/* Yemen Phone */}
          <div className="relative">
            <Phone className="w-5 h-5 text-ink-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-phone"
              type="tel"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="رقم الهاتف اليمني (مثال: 771234567)"
              className="neu-input pr-12 pl-24 text-left font-medium tabular-nums"
            />
            {norm?.valid && norm.carrier && (
              <span
                className={`absolute left-3 top-1/2 -translate-y-1/2 rounded-full border px-2 py-0.5 text-[10px] font-bold ${carrierBadgeClass(norm.carrier)}`}
              >
                {norm.carrier}
              </span>
            )}
          </div>

          {/* Password */}
          <div className="relative">
            <Lock className="w-5 h-5 text-ink-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور (8 أحرف على الأقل)"
              className="neu-input pr-12 pl-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-tealbrand-600 transition"
            >
              {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
            </button>
          </div>

          {/* Confirm Password */}
          <div className="relative">
            <Lock className="w-5 h-5 text-ink-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="تأكيد كلمة المرور"
              className="neu-input pr-12"
            />
          </div>

          <button
            id="register-submit"
            type="submit"
            disabled={busy}
            className="neu-btn-primary w-full py-3.5 text-base relative mt-2"
          >
            <span>{busy ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب'}</span>
            <span className="absolute left-2.5 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowLeft className="w-4 h-4 text-white" />
            </span>
          </button>
        </form>

        <div className="w-full flex items-center gap-3 my-5">
          <div className="h-px flex-1 bg-ink-400/30" />
          <span className="text-[11px] font-bold text-ink-500 dark:text-blue-200/70">
            أو المتابعة عبر
          </span>
          <div className="h-px flex-1 bg-ink-400/30" />
        </div>

        <button
          type="button"
          id="register-google-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const u = await loginWithGoogle();
              showToast(`مرحباً بك، ${u.name}!`, 'success');
              router.push('/');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'تعذر الدخول عبر جوجل');
            } finally {
              setBusy(false);
            }
          }}
          className="neu-btn-secondary w-full py-3 text-sm font-bold flex items-center justify-center gap-3 mb-3"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.16-2 3.71-4.94 3.71-8.7z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.71-2.88c-.98.66-2.23 1.06-3.57 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          </svg>
          <span>التسجيل المباشر بحساب جوجل</span>
        </button>

        <Link
          href="/login"
          id="go-to-login"
          className="neu-btn-secondary w-full py-3 text-sm font-bold text-tealbrand-700 dark:text-blue-200"
        >
          لديك حساب بالفعل؟ تسجيل الدخول
        </Link>
      </main>

      <footer className="relative z-10 text-center pt-3">
        <p className="text-[11px] font-semibold tracking-widest text-ink-500 dark:text-blue-200/60">
          مسار اليمن • دليل النقل الموثق
        </p>
      </footer>
    </div>
  );
}
