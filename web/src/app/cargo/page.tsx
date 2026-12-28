'use client';

import React, { useMemo, useState } from 'react';
import {
  Box,
  Copy,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  CARGO_CATALOG,
  CARGO_TIERS,
  type CargoService,
  type CargoTier,
} from '@/lib/cargoCatalog';
import { carrierBadgeClass } from '@/lib/constants';
import { useOffline } from '@/components/OfflineProvider';

const CARGO_GOVS = ['الكل', 'صنعاء', 'عدن', 'تعز', 'حضرموت - المكلا', 'إب', 'الحديدة', 'مأرب'];

export default function CargoPage() {
  const { showToast } = useOffline();
  const [selectedGov, setSelectedGov] = useState('الكل');
  const [selectedTier, setSelectedTier] = useState<'all' | CargoTier>('all');
  const [fromStreet, setFromStreet] = useState('');
  const [toStreet, setToStreet] = useState('');
  const [activeCargo, setActiveCargo] = useState<CargoService | null>(null);
  const [loadDesc, setLoadDesc] = useState('');
  const [needWorkers, setNeedWorkers] = useState(false);

  const filtered = useMemo(() => {
    return CARGO_CATALOG.filter((c) => {
      if (selectedGov !== 'الكل' && c.governorate !== selectedGov) return false;
      if (selectedTier !== 'all' && c.tier !== selectedTier) return false;
      return true;
    });
  }, [selectedGov, selectedTier]);

  const buildCargoMessage = (c: CargoService) => {
    const lines = [
      `السلام عليكم (${c.providerName})،`,
      `أرغب بطلب نقل / شحن عبر تطبيق *مسار اليمن*:`,
      `• المحافظة: ${c.governorate}`,
      `• فئة الحمولة: ${CARGO_TIERS[c.tier].label}`,
      fromStreet ? `• نقطة التحميل (الشارع/الحي): ${fromStreet}` : null,
      toStreet ? `• نقطة التنزيل (الشارع/الوجهة): ${toStreet}` : null,
      loadDesc ? `• وصف الحمولة / الطلب: ${loadDesc}` : null,
      `• عمال تحميل وتنزيل: ${needWorkers ? 'نعم، مطلوب عمال' : 'لا يلزم'}`,
      `يرجى تأكيد التوفر والسعر. شكراً لكم.`,
    ];
    return lines.filter(Boolean).join('\n');
  };

  const copyMessage = async (c: CargoService) => {
    try {
      await navigator.clipboard.writeText(buildCargoMessage(c));
      showToast('تم نسخ تفاصيل طلب النقل بنجاح.', 'success');
    } catch {
      showToast('تعذر النسخ التلقائي.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-l from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white p-5 sm:p-7 shadow-[0_14px_34px_-10px_rgba(37,99,235,0.45)] space-y-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            النقل والطلبات والحمولات (خفيفة • متوسطة • ثقيلة)
          </h1>
          <p className="text-sm text-blue-100 leading-relaxed">
            اطلب سيارة توصيل طلبات خفيفة، دينا لنقل العفش والبضائع المتوسطة، أو شاحنة وتريلة
            للحمولات الثقيلة داخل المحافظة أو بين المحافظات.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="bg-white/95 dark:bg-[#0F1936]/95 rounded-2xl p-4 text-ink-900 dark:text-white space-y-3 shadow-lg">
          {/* Governorate Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CARGO_GOVS.map((gov) => (
              <button
                key={gov}
                type="button"
                onClick={() => setSelectedGov(gov)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedGov === gov
                    ? 'bg-tealbrand-600 text-white shadow-sm'
                    : 'bg-sand-100 dark:bg-blue-950/70 text-ink-700 dark:text-blue-200 hover:bg-sand-200'
                }`}
              >
                {gov}
              </button>
            ))}
          </div>

          {/* 3 Load Weight Tiers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setSelectedTier('all')}
              className={`rounded-2xl px-3 py-2 text-xs font-bold transition ${
                selectedTier === 'all'
                  ? 'bg-tealbrand-600 text-white shadow-sm'
                  : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100'
              }`}
            >
              كل الحمولات
            </button>
            <button
              type="button"
              onClick={() => setSelectedTier('light')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold transition ${
                selectedTier === 'light'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              خفيفة وطلبات
            </button>
            <button
              type="button"
              onClick={() => setSelectedTier('medium')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold transition ${
                selectedTier === 'medium'
                  ? 'bg-tealbrand-600 text-white shadow-sm'
                  : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              متوسطة (دينا)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTier('heavy')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold transition ${
                selectedTier === 'heavy'
                  ? 'bg-ochre-600 text-white shadow-sm'
                  : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              ثقيلة (شاحنات)
            </button>
          </div>

          {/* Pickup & Dropoff Street */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative">
              <MapPin className="w-4 h-4 text-tealbrand-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={fromStreet}
                onChange={(e) => setFromStreet(e.target.value)}
                placeholder="من الشارع / الحي (نقطة التحميل)..."
                className="masar-input pr-10 py-2 text-xs"
              />
            </div>
            <div className="relative">
              <Navigation className="w-4 h-4 text-ochre-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={toStreet}
                onChange={(e) => setToStreet(e.target.value)}
                placeholder="إلى الشارع / الوجهة (نقطة التنزيل)..."
                className="masar-input pr-10 py-2 text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Cargo Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const tierMeta = CARGO_TIERS[item.tier];
          return (
            <article key={item.id} className="masar-card p-5 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tierMeta.badgeClass}`}
                  >
                    {tierMeta.label}
                  </span>
                  <span className="rounded-full bg-sand-100 dark:bg-blue-950 px-2.5 py-0.5 text-[11px] font-bold text-ink-700 dark:text-blue-200">
                    {item.governorate}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${carrierBadgeClass(item.carrier)}`}
                  >
                    {item.carrier}
                  </span>
                </div>
                <span className="text-xs font-extrabold text-tealbrand-700 dark:text-blue-300">
                  {item.estimatedFare} {item.currencyShort}
                </span>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-ink-900 dark:text-white">{item.title}</h2>
                <p className="text-xs text-ink-500 dark:text-blue-200/75 mt-0.5">
                  {item.providerName} • {item.vehicleType} ({item.maxCapacity})
                </p>
              </div>

              <div className="rounded-2xl bg-sand-100/90 dark:bg-blue-950/50 px-3.5 py-2.5 text-xs space-y-1">
                <p className="font-semibold text-ink-800 dark:text-blue-100">
                  التغطية: {item.coverage}
                </p>
                {item.workersAvailable && (
                  <p className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-bold">
                    <Users className="w-3.5 h-3.5" />
                    يتوفر عمال تحميل وتفريغ عند الطلب
                  </p>
                )}
              </div>

              <p className="text-xs text-ink-500 dark:text-blue-200/70 leading-relaxed">{item.notes}</p>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <a href={`tel:+967${item.phone}`} className="neu-btn-primary py-2.5 px-3 text-xs">
                  <Phone className="w-3.5 h-3.5" />
                  اتصال
                </a>
                <a
                  href={`https://wa.me/967${item.phone}?text=${encodeURIComponent(buildCargoMessage(item))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-bold transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  واتساب
                </a>
                <button
                  type="button"
                  onClick={() => setActiveCargo(item)}
                  className="neu-btn-secondary py-2.5 px-3 text-xs"
                >
                  طلب نقل
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Quick Cargo Order Modal */}
      {activeCargo && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 p-0 sm:p-4 backdrop-blur-[1px]"
          onClick={() => setActiveCargo(null)}
        >
          <div
            className="w-full sm:max-w-lg masar-card p-5 space-y-4 rounded-t-3xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-ink-900 dark:text-white">
                طلب نقل — {activeCargo.providerName}
              </h2>
              <button
                type="button"
                onClick={() => setActiveCargo(null)}
                className="neu-icon-btn w-8 h-8"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={loadDesc}
                onChange={(e) => setLoadDesc(e.target.value)}
                placeholder="وصف الحمولة أو الطلب (مثال: غرفة نوم + ثلاجة، أو 5 كراتين)"
                className="masar-input text-xs"
              />
              <label className="inline-flex items-center gap-2 text-xs font-bold text-ink-700 dark:text-blue-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={needWorkers}
                  onChange={(e) => setNeedWorkers(e.target.checked)}
                  className="w-4 h-4 accent-[#2563EB]"
                />
                <span>أحتاج عمال تحميل وتنزيل</span>
              </label>
            </div>

            <div className="rounded-2xl bg-sand-100 dark:bg-blue-950/60 p-3 text-xs leading-relaxed whitespace-pre-line text-ink-700 dark:text-blue-100">
              {buildCargoMessage(activeCargo)}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`https://wa.me/967${activeCargo.phone}?text=${encodeURIComponent(buildCargoMessage(activeCargo))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 text-xs font-bold transition"
              >
                <MessageCircle className="w-4 h-4" />
                إرسال عبر واتساب
              </a>
              <button
                type="button"
                onClick={() => void copyMessage(activeCargo)}
                className="neu-btn-secondary py-3 text-xs"
              >
                <Copy className="w-4 h-4" />
                نسخ الطلب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
