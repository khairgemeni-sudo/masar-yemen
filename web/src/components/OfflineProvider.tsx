'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getLocalDb } from '@/lib/offline/db';
import { flushOutbox, getLastSyncedAt, syncFromServer } from '@/lib/offline/syncEngine';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface OfflineContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  driversCount: number;
  faresCount: number;
  outboxCount: number;
  canInstall: boolean;
  syncNow: (forceFull?: boolean) => Promise<void>;
  refreshCounts: () => Promise<void>;
  triggerInstall: () => Promise<void>;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [driversCount, setDriversCount] = useState(0);
  const [faresCount, setFaresCount] = useState(0);
  const [outboxCount, setOutboxCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const syncingRef = useRef(false);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshCounts = useCallback(async () => {
    const db = getLocalDb();
    if (!db) return;
    const [dCount, fCount, oCount, synced] = await Promise.all([
      db.drivers.count(),
      db.fares.count(),
      db.outbox.count(),
      getLastSyncedAt(),
    ]);
    setDriversCount(dCount);
    setFaresCount(fCount);
    setOutboxCount(oCount);
    setLastSyncedAt(synced);
  }, []);

  const syncNow = useCallback(
    async (forceFull = false) => {
      if (syncingRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
        showToast('أنت حالياً بدون إنترنت — يتم العرض من الذاكرة المحلية.', 'warning');
        return;
      }

      syncingRef.current = true;
      setIsSyncing(true);
      try {
        // Flush any queued offline submissions/reports first
        const outboxRes = await flushOutbox();
        if (outboxRes.sent > 0) {
          showToast(`تم إرسال ${outboxRes.sent} طلب/بلاغ محفوظ فور عودة الاتصال.`, 'success');
        }

        const res = await syncFromServer(forceFull);
        await refreshCounts();
        if (res.ok) {
          if (forceFull || (res.updatedDrivers ?? 0) > 0 || (res.updatedFares ?? 0) > 0) {
            showToast(
              res.mode === 'full'
                ? 'تمت مزامنة الدليل والتسعيرة للعمل بدون إنترنت.'
                : `تم تحديث ${res.updatedDrivers ?? 0} رقم و${res.updatedFares ?? 0} تسعيرة.`,
              'success'
            );
          }
        } else if (forceFull) {
          showToast(res.error || 'تعذر الاتصال بالخادم، يعمل التطبيق من البيانات المحفوظة.', 'warning');
        }
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [refreshCounts, showToast]
  );

  useEffect(() => {
    setIsOnline(navigator.onLine);
    void refreshCounts().then(() => {
      if (navigator.onLine) {
        void syncNow(false);
      }
    });

    // Register Service Worker for offline PWA
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in restricted browsers
      });
    }

    const handleOnline = () => {
      setIsOnline(true);
      showToast('عاد الاتصال بالإنترنت — جارٍ المزامنة وإرسال الطلبات المعلقة.', 'info');
      void syncNow(false);
    };

    const handleOffline = () => {
      setIsOnline(false);
      showToast('انقطع الإنترنت — يمكنك متابعة البحث والحاسبة من البيانات المحفوظة.', 'warning');
    };

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [refreshCounts, showToast, syncNow]);

  const triggerInstall = useCallback(async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === 'accepted') {
      setInstallEvent(null);
      showToast('تم تثبيت تطبيق مسار اليمن على جهازك بنجاح.', 'success');
    }
  }, [installEvent, showToast]);

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        isSyncing,
        lastSyncedAt,
        driversCount,
        faresCount,
        outboxCount,
        canInstall: Boolean(installEvent),
        syncNow,
        refreshCounts,
        triggerInstall,
        showToast,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-6 md:right-auto md:max-w-sm z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-lg transition ${
              t.tone === 'success'
                ? 'bg-tealbrand-700 text-white border-tealbrand-800'
                : t.tone === 'warning'
                  ? 'bg-ochre-600 text-white border-ochre-700'
                  : t.tone === 'error'
                    ? 'bg-red-700 text-white border-red-800'
                    : 'bg-ink-900 text-white border-ink-700'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) {
    throw new Error('useOffline must be used inside OfflineProvider');
  }
  return ctx;
}
