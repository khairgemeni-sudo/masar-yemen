'use client';

import React, { useMemo, useState } from 'react';
import { Copy, MessageCircle, X } from 'lucide-react';
import type { PublicDriver } from '@/lib/api';
import { useOffline } from './OfflineProvider';

interface BookingModalProps {
  driver: PublicDriver;
  onClose: () => void;
}

export function BookingModal({ driver, onClose }: BookingModalProps) {
  const { showToast } = useOffline();
  const defaultRoute = driver.routes[0]
    ? `${driver.routes[0].fromGov} ← ${driver.routes[0].toGov}`
    : '';
  const [routeText, setRouteText] = useState(defaultRoute);
  const [travelDate, setTravelDate] = useState('');
  const [seats, setSeats] = useState(1);
  const [serviceMode, setServiceMode] = useState<'مقعد' | 'مشوار خاص'>('مقعد');
  const [passengerName, setPassengerName] = useState('');
  const [pickupNote, setPickupNote] = useState('');

  const messageText = useMemo(() => {
    const lines = [
      `السلام عليكم أخي ${driver.name}،`,
      `أرغب بالحجز عبر تطبيق *مسار اليمن*:`,
      routeText ? `• خط السير: ${routeText}` : null,
      `• النوع: ${serviceMode === 'مشوار خاص' ? 'مشوار خاص كامل' : `${seats} مقعد`}`,
      travelDate ? `• التاريخ المفضل: ${travelDate}` : null,
      passengerName ? `• اسم الراكب: ${passengerName}` : null,
      pickupNote ? `• نقطة الركوب / ملاحظة: ${pickupNote}` : null,
      `يرجى تأكيد التوفر والتسعيرة. شكراً لكم.`,
    ];
    return lines.filter(Boolean).join('\n');
  }, [driver.name, routeText, serviceMode, seats, travelDate, passengerName, pickupNote]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      showToast('تم نسخ رسالة الحجز السريع بنجاح.', 'success');
    } catch {
      showToast('تعذر النسخ التلقائي، يمكنك تحديد الرسالة ونسخها.', 'warning');
    }
  };

  const whatsappUrl = `https://wa.me/967${driver.normalizedPhone}?text=${encodeURIComponent(messageText)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 p-0 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-sand-300 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-sand-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink-900">حجز سريع — {driver.name}</h2>
            <p className="text-xs text-ink-500 mt-0.5 tabular-nums" dir="ltr">
              +967 {driver.normalizedPhone}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl bg-sand-100 hover:bg-sand-200 flex items-center justify-center text-ink-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {driver.routes.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1.5">خط السير</label>
              <select
                value={routeText}
                onChange={(e) => setRouteText(e.target.value)}
                className="masar-input"
              >
                {driver.routes.map((r, i) => {
                  const val = `${r.fromGov} ← ${r.toGov}`;
                  return (
                    <option key={`${val}-${i}`} value={val}>
                      {val}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1.5">نوع الحجز</label>
              <select
                value={serviceMode}
                onChange={(e) => setServiceMode(e.target.value as 'مقعد' | 'مشوار خاص')}
                className="masar-input"
              >
                <option value="مقعد">حجز مقاعد</option>
                <option value="مشوار خاص">مشوار خاص كامل</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1.5">عدد المقاعد</label>
              <input
                type="number"
                min={1}
                max={20}
                disabled={serviceMode === 'مشوار خاص'}
                value={seats}
                onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                className="masar-input tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1.5">تاريخ السفر</label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="masar-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-700 mb-1.5">اسمك (اختياري)</label>
              <input
                type="text"
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder="مثال: أحمد"
                className="masar-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1.5">
              نقطة الركوب أو ملاحظات
            </label>
            <input
              type="text"
              value={pickupNote}
              onChange={(e) => setPickupNote(e.target.value)}
              placeholder="مثال: الانطلاق صباحاً مع حقيبتين"
              className="masar-input"
            />
          </div>

          <div className="rounded-xl bg-sand-100 border border-sand-300 p-3 text-xs leading-relaxed text-ink-700 whitespace-pre-line">
            {messageText}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 text-sm font-semibold transition"
            >
              <MessageCircle className="w-4 h-4" />
              إرسال واتساب
            </a>
            <button type="button" onClick={handleCopy} className="masar-btn-secondary py-3">
              <Copy className="w-4 h-4" />
              نسخ الرسالة
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
