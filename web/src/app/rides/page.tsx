'use client';

import React, { useMemo, useState } from 'react';
import {
  Bus,
  Car,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  LOCAL_RIDES_CATALOG,
  YEMEN_STOPS_BY_GOV,
  type LocalRideService,
} from '@/lib/localRides';
import { carrierBadgeClass } from '@/lib/constants';
import { useOffline } from '@/components/OfflineProvider';

const RIDE_GOVS = ['الكل', 'صنعاء', 'عدن', 'تعز', 'إب', 'حضرموت - المكلا', 'الحديدة', 'مأرب', 'ذمار'];

export default function RidesPage() {
  const { showToast } = useOffline();
  const [selectedGov, setSelectedGov] = useState('الكل');
  const [category, setCategory] = useState<'all' | 'private_ride' | 'dedicated_bus' | 'parcel_delivery'>('all');
  const [firstStop, setFirstStop] = useState('');
  const [lastStop, setLastStop] = useState('');
  const [tripType, setTripType] = useState<'one_way' | 'round_trip'>('one_way');
  const [waitMinutes, setWaitMinutes] = useState('30 دقيقة');
  const [activeRequest, setActiveRequest] = useState<LocalRideService | null>(null);
  const [passengerName, setPassengerName] = useState('');
  const [requestNote, setRequestNote] = useState('');

  const stopsForGov = useMemo(() => {
    if (selectedGov !== 'الكل' && YEMEN_STOPS_BY_GOV[selectedGov]) {
      return YEMEN_STOPS_BY_GOV[selectedGov];
    }
    return Object.values(YEMEN_STOPS_BY_GOV).flat();
  }, [selectedGov]);

  const filteredRides = useMemo(() => {
    return LOCAL_RIDES_CATALOG.filter((item) => {
      if (selectedGov !== 'الكل' && item.governorate !== selectedGov) return false;
      if (category !== 'all' && item.serviceCategory !== category) return false;
      if (firstStop.trim()) {
        const fs = firstStop.trim().toLowerCase();
        if (!`${item.firstStop} ${item.title} ${item.notes}`.toLowerCase().includes(fs)) {
          return false;
        }
      }
      if (lastStop.trim()) {
        const ls = lastStop.trim().toLowerCase();
        if (!`${item.lastStop} ${item.title} ${item.notes}`.toLowerCase().includes(ls)) {
          return false;
        }
      }
      return true;
    });
  }, [selectedGov, category, firstStop, lastStop]);

  const buildRequestMessage = (ride: LocalRideService) => {
    const lines = [
      `السلام عليكم (${ride.providerName})،`,
      `أرغب بطلب توصيل عبر تطبيق *مسار اليمن*:`,
      `• المحافظة: ${ride.governorate}`,
      `• نوع الخدمة: ${
        ride.serviceCategory === 'dedicated_bus'
          ? 'توصيل عبر باص مخصص'
          : ride.serviceCategory === 'parcel_delivery'
            ? 'توصيل طلبات وأمانات'
            : 'مشوار خاص داخل المدينة'
      }`,
      `• نوع المشوار: ${tripType === 'round_trip' ? `ذهاب وعودة (انتظار: ${waitMinutes})` : 'ذهاب فقط'}`,
      `• من الشارع / أول نقطة انطلاق: ${firstStop || ride.firstStop}`,
      `• إلى الشارع / آخر موقف: ${lastStop || ride.lastStop}`,
      passengerName ? `• الاسم: ${passengerName}` : null,
      requestNote ? `• ملاحظة: ${requestNote}` : null,
      `يرجى تأكيد التوفر والأجرة. شكراً لكم.`,
    ];
    return lines.filter(Boolean).join('\n');
  };

  const copyRideMessage = async (ride: LocalRideService) => {
    try {
      await navigator.clipboard.writeText(buildRequestMessage(ride));
      showToast('تم نسخ رسالة طلب التوصيل بنجاح.', 'success');
    } catch {
      showToast('تعذر النسخ التلقائي.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-l from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white p-5 sm:p-7 shadow-[0_14px_34px_-10px_rgba(37,99,235,0.45)] space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>بديل أوبر الموثق في اليمن • يعمل بدون إنترنت</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              المشاوير الخاصة وتوصيلات الباصات داخل المحافظات
            </h1>
            <p className="text-sm text-blue-100 leading-relaxed">
              لأن خدمات مثل أوبر غير متوفرة في اليمن، وفرنا لك قسماً مخصصاً للمشاوير الخاصة داخل
              المدينة وباصات التوصيل المخصصة (هايس / دباب) وتوصيل الأمانات — اختر محافظتك وأول
              نقطة انطلاق وآخر موقف.
            </p>
          </div>
        </div>

        {/* Governorate & Stop Filter Bar */}
        <div className="bg-white/95 dark:bg-[#0F1936]/95 rounded-2xl p-4 text-ink-900 dark:text-white space-y-3 shadow-lg">
          {/* Governorate Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {RIDE_GOVS.map((gov) => (
              <button
                key={gov}
                type="button"
                onClick={() => {
                  setSelectedGov(gov);
                  setFirstStop('');
                  setLastStop('');
                }}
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

          {/* Service Type Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'all', label: 'الكل', icon: Sparkles },
                { id: 'dedicated_bus', label: 'باصات توصيل مخصصة', icon: Bus },
                { id: 'private_ride', label: 'مشاوير خاصة', icon: Car },
                { id: 'parcel_delivery', label: 'توصيل طلبات وأمانات', icon: Package },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-tealbrand-600 text-white shadow-sm'
                      : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100 hover:bg-sand-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Street-to-Street & Round-Trip Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative">
              <MapPin className="w-4 h-4 text-tealbrand-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                list="rides-first-stops"
                value={firstStop}
                onChange={(e) => setFirstStop(e.target.value)}
                placeholder="من الشارع / الحي (أول نقطة انطلاق)..."
                className="masar-input pr-10 py-2 text-xs"
              />
              <datalist id="rides-first-stops">
                {stopsForGov.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="relative">
              <Navigation className="w-4 h-4 text-ochre-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                list="rides-last-stops"
                value={lastStop}
                onChange={(e) => setLastStop(e.target.value)}
                placeholder="إلى الشارع / الحي (آخر موقف)..."
                className="masar-input pr-10 py-2 text-xs"
              />
              <datalist id="rides-last-stops">
                {stopsForGov.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setTripType('one_way')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                tripType === 'one_way'
                  ? 'bg-tealbrand-600 text-white'
                  : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100'
              }`}
            >
              ذهاب فقط
            </button>
            <button
              type="button"
              onClick={() => setTripType('round_trip')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                tripType === 'round_trip'
                  ? 'bg-tealbrand-600 text-white'
                  : 'bg-sand-100 dark:bg-blue-950/60 text-ink-700 dark:text-blue-100'
              }`}
            >
              ذهاب وعودة (مع انتظار)
            </button>
            {tripType === 'round_trip' && (
              <input
                type="text"
                value={waitMinutes}
                onChange={(e) => setWaitMinutes(e.target.value)}
                placeholder="مدة الانتظار (مثال: 30 دقيقة)"
                className="masar-input py-1.5 text-xs w-44"
              />
            )}
          </div>
        </div>
      </section>

      {/* Rides List */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredRides.map((ride) => (
          <article key={ride.id} className="masar-card p-5 flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                    ride.serviceCategory === 'dedicated_bus'
                      ? 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200'
                      : ride.serviceCategory === 'parcel_delivery'
                        ? 'bg-ochre-50 text-ochre-700 border-ochre-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {ride.serviceCategory === 'dedicated_bus' ? (
                    <>
                      <Bus className="w-3.5 h-3.5" /> باص توصيل مخصص
                    </>
                  ) : ride.serviceCategory === 'parcel_delivery' ? (
                    <>
                      <Package className="w-3.5 h-3.5" /> توصيل طلبات وأمانات
                    </>
                  ) : (
                    <>
                      <Car className="w-3.5 h-3.5" /> مشوار خاص
                    </>
                  )}
                </span>
                <span className="rounded-full bg-sand-100 dark:bg-blue-950 px-2.5 py-0.5 text-[11px] font-bold text-ink-700 dark:text-blue-200">
                  {ride.governorate}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${carrierBadgeClass(ride.carrier)}`}
                >
                  {ride.carrier}
                </span>
              </div>

              <span className="text-xs font-extrabold text-tealbrand-700 dark:text-blue-300 tabular-nums">
                {ride.estimatedFare} {ride.currencyShort}
              </span>
            </div>

            <div>
              <h2 className="text-base font-extrabold text-ink-900 dark:text-white">{ride.title}</h2>
              <p className="text-xs text-ink-500 dark:text-blue-200/75 mt-0.5">
                {ride.providerName} • {ride.vehicleType}
              </p>
            </div>

            {/* First Stop -> Last Stop */}
            <div className="rounded-2xl bg-sand-100/90 dark:bg-blue-950/50 border border-white/80 dark:border-blue-800/40 px-3.5 py-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-ink-900 dark:text-white">
                  <MapPin className="w-3.5 h-3.5 text-tealbrand-600" />
                  أول نقطة انطلاق: {ride.firstStop}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink-700 dark:text-blue-200">
                  <Navigation className="w-3.5 h-3.5 text-ochre-600" />
                  آخر موقف: {ride.lastStop}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-500 dark:text-blue-300/70">
                  <Clock className="w-3 h-3" />
                  {ride.hours}
                </span>
              </div>
            </div>

            <p className="text-xs text-ink-500 dark:text-blue-200/70 leading-relaxed">{ride.notes}</p>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <a href={`tel:+967${ride.phone}`} className="neu-btn-primary py-2.5 px-3 text-xs">
                <Phone className="w-3.5 h-3.5" />
                اتصال
              </a>
              <a
                href={`https://wa.me/967${ride.phone}?text=${encodeURIComponent(buildRequestMessage(ride))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-bold transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                واتساب
              </a>
              <button
                type="button"
                onClick={() => setActiveRequest(ride)}
                className="neu-btn-secondary py-2.5 px-3 text-xs"
              >
                طلب توصيل
              </button>
            </div>
          </article>
        ))}

        {filteredRides.length === 0 && (
          <div className="md:col-span-2 masar-card p-10 text-center space-y-2">
            <p className="text-sm font-bold text-ink-900 dark:text-white">
              لا توجد توصيلات مطابقة للخيارات المحددة حالياً
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedGov('الكل');
                setCategory('all');
                setFirstStop('');
                setLastStop('');
              }}
              className="neu-btn-secondary text-xs"
            >
              عرض كل المشاوير والباصات المخصصة
            </button>
          </div>
        )}
      </section>

      {/* Quick Ride Request Modal */}
      {activeRequest && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 p-0 sm:p-4 backdrop-blur-[1px]"
          onClick={() => setActiveRequest(null)}
        >
          <div
            className="w-full sm:max-w-lg masar-card p-5 space-y-4 rounded-t-3xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-ink-900 dark:text-white">
                طلب توصيل — {activeRequest.providerName}
              </h2>
              <button
                type="button"
                onClick={() => setActiveRequest(null)}
                className="neu-icon-btn w-8 h-8"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder="اسمك (اختياري)"
                className="masar-input text-xs"
              />
              <input
                type="text"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="ملاحظة (عدد الركاب / نوع الطلب)"
                className="masar-input text-xs"
              />
            </div>

            <div className="rounded-2xl bg-sand-100 dark:bg-blue-950/60 p-3 text-xs leading-relaxed whitespace-pre-line text-ink-700 dark:text-blue-100">
              {buildRequestMessage(activeRequest)}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`https://wa.me/967${activeRequest.phone}?text=${encodeURIComponent(buildRequestMessage(activeRequest))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 text-xs font-bold transition"
              >
                <MessageCircle className="w-4 h-4" />
                إرسال عبر واتساب
              </a>
              <button
                type="button"
                onClick={() => void copyRideMessage(activeRequest)}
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
