'use client';

import React, { useEffect, useState } from 'react';

const SPLASH_SEEN_KEY = 'masar_splash_seen_v1';

export function SplashScreen() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seen = sessionStorage.getItem(SPLASH_SEEN_KEY);
    if (seen) return;

    setVisible(true);
    sessionStorage.setItem(SPLASH_SEEN_KEY, '1');

    const fadeTimer = window.setTimeout(() => setFading(true), 1450);
    const hideTimer = window.setTimeout(() => setVisible(false), 1950);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      id="masar-splash-screen"
      onClick={() => {
        setFading(true);
        window.setTimeout(() => setVisible(false), 250);
      }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#EBF0FA] dark:bg-[#0B1226] px-6 transition-opacity duration-500 cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Floating 3D Soft-Blue Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-gradient-to-br from-blue-400/40 via-blue-500/20 to-transparent border border-white/60 dark:from-blue-600/25 dark:border-blue-400/15 animate-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 -left-16 w-44 h-44 rounded-full bg-gradient-to-br from-white/80 via-blue-200/60 to-blue-400/30 dark:from-blue-800/40 dark:to-blue-950/30 shadow-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-gradient-to-tr from-blue-400/30 via-blue-200/30 to-white/60 dark:from-blue-700/20 dark:to-transparent border border-white/50"
      />

      {/* Center Logo & Animated Route */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
        <div className="relative mb-7">
          {/* Outer glowing ring */}
          <div className="absolute -inset-3 rounded-[2.5rem] bg-gradient-to-tr from-blue-500/30 via-sky-400/20 to-indigo-500/30 blur-lg animate-pulse" />
          <div className="relative neu-logo-tile w-32 h-32 flex items-center justify-center p-5">
            <img
              src="/icon.svg"
              alt="شعار مسار اليمن"
              className="w-full h-full object-contain drop-shadow-lg"
            />
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink-900 dark:text-white tracking-tight">
          مسار اليمن
        </h1>
        <p className="text-sm text-ink-500 dark:text-blue-200/80 mt-2 font-medium leading-relaxed">
          دليل السفر الموثق، المشاوير الخاصة، وتوصيلات الباصات في جميع محافظات اليمن
        </p>

        {/* Animated Route Dots & Progress Bar */}
        <div className="w-56 mt-8 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-tealbrand-700 dark:text-blue-300">
            <span>أول نقطة انطلاق</span>
            <span>آخر موقف</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/80 dark:bg-blue-950/80 border border-white dark:border-blue-800/40 overflow-hidden shadow-inner">
            <div className="h-full w-full rounded-full bg-gradient-to-l from-[#1E7BFF] via-[#2563EB] to-[#3B49DF] animate-[pulse_1.2s_ease-in-out_infinite]" />
          </div>
        </div>

        <span className="mt-6 text-[11px] font-semibold text-ink-400 dark:text-blue-300/60">
          يعمل بالإنترنت وبدون إنترنت • اضغط للتخطي
        </span>
      </div>
    </div>
  );
}
