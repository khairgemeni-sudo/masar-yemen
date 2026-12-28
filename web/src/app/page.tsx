'use client';

import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import {
  ArrowLeftRight,
  BadgeCheck,
  CalendarCheck,
  Car,
  Copy,
  Flag,
  Heart,
  Layers,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  PlusCircle,
  X,
} from 'lucide-react';
import type { PublicDriver } from '@/lib/api';
import { getLocalDb } from '@/lib/offline/db';
import {
  ALL_LOCATIONS,
  CARRIERS,
  VEHICLE_TYPES,
  YEMEN_GOVERNORATES,
  carrierBadgeClass,
} from '@/lib/constants';
import { YEMEN_STOPS_BY_GOV } from '@/lib/localRides';
import { normalizeYemenPhone } from '@/lib/phone';
import { useOffline } from '@/components/OfflineProvider';
import { BookingModal } from '@/components/BookingModal';
import { ReportModal } from '@/components/ReportModal';
import { ReviewsModal } from '@/components/ReviewsModal';

const QUICK_GOVS = ['صنعاء', 'عدن', 'تعز', 'إب', 'حضرموت - المكلا', 'الحديدة', 'مأرب', 'ذمار', 'شبوة'];

export default function DirectoryPage() {
  const { showToast, isSyncing, driversCount, syncNow } = useOffline();
  const [query, setQuery] = useState('');
  const [selectedGov, setSelectedGov] = useState('');
  const [fromGov, setFromGov] = useState('');
  const [toGov, setToGov] = useState('');
  const [firstStop, setFirstStop] = useState('');
  const [lastStop, setLastStop] = useState('');
  const [groupByGov, setGroupByGov] = useState(false);
  const [vehicleType, setVehicleType] = useState('');
  const [carrier, setCarrier] = useState('');
  const [verifiedLevel, setVerifiedLevel] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [bookingDriver, setBookingDriver] = useState<PublicDriver | null>(null);
  const [reportingDriver, setReportingDriver] = useState<PublicDriver | null>(null);
  const [reviewingDriver, setReviewingDriver] = useState<PublicDriver | null>(null);

  const drivers = useLiveQuery(async () => {
    const db = getLocalDb();
    if (!db) return [];
    return db.drivers.toArray();
  }, []);

  const favoriteIdsList = useLiveQuery(async () => {
    const db = getLocalDb();
    if (!db) return [];
    const rows = await db.favorites.toArray();
    return rows.map((r) => r.driverId);
  }, []);

  const favoriteSet = useMemo(() => new Set(favoriteIdsList || []), [favoriteIdsList]);

  const activeGovForStops = selectedGov || fromGov;
  const availableFirstStops = useMemo(() => {
    if (activeGovForStops && YEMEN_STOPS_BY_GOV[activeGovForStops]) {
      return YEMEN_STOPS_BY_GOV[activeGovForStops];
    }
    return Object.values(YEMEN_STOPS_BY_GOV).flat();
  }, [activeGovForStops]);

  const availableLastStops = useMemo(() => {
    if (toGov && YEMEN_STOPS_BY_GOV[toGov]) {
      return YEMEN_STOPS_BY_GOV[toGov];
    }
    return Object.values(YEMEN_STOPS_BY_GOV).flat();
  }, [toGov]);

  const filteredDrivers = useMemo(() => {
    const list = drivers || [];
    const q = query.trim().toLowerCase();
    const normQuery = q ? normalizeYemenPhone(q) : null;
    const phoneDigits = q
      .replace(/[^\d٠-٩۰-۹]/g, '')
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

    return list
      .filter((d) => {
        if (favoritesOnly && !favoriteSet.has(d.id)) return false;
        if (vehicleType && d.vehicleType !== vehicleType) return false;
        if (carrier && d.carrier !== carrier) return false;
        if (verifiedLevel && String(d.verifiedLevel) !== verifiedLevel) return false;

        if (selectedGov) {
          const matchesGov =
            d.routes.some((r) => r.fromGov === selectedGov || r.toGov === selectedGov) ||
            (d.station || '').includes(selectedGov);
          if (!matchesGov) return false;
        }

        if (fromGov || toGov) {
          const matchRoute = d.routes.some((r) => {
            const okFrom = !fromGov || r.fromGov === fromGov;
            const okTo = !toGov || r.toGov === toGov;
            return okFrom && okTo;
          });
          if (!matchRoute) return false;
        }

        if (firstStop.trim()) {
          const fs = firstStop.trim().toLowerCase();
          const hitFirst =
            (d.station || '').toLowerCase().includes(fs) ||
            (d.notes || '').toLowerCase().includes(fs) ||
            d.routes.some((r) => r.fromGov.toLowerCase().includes(fs));
          if (!hitFirst) return false;
        }

        if (lastStop.trim()) {
          const ls = lastStop.trim().toLowerCase();
          const hitLast =
            (d.station || '').toLowerCase().includes(ls) ||
            (d.notes || '').toLowerCase().includes(ls) ||
            d.routes.some((r) => r.toGov.toLowerCase().includes(ls));
          if (!hitLast) return false;
        }

        if (q) {
          const haystack = [
            d.name,
            d.normalizedPhone,
            d.station || '',
            d.vehicleModel || '',
            d.vehicleType,
            d.notes || '',
            ...d.routes.flatMap((r) => [r.fromGov, r.toGov]),
          ]
            .join(' ')
            .toLowerCase();

          const phoneHit =
            (normQuery?.valid &&
              normQuery.normalized &&
              d.normalizedPhone.includes(normQuery.normalized)) ||
            (phoneDigits.length >= 2 && d.normalizedPhone.includes(phoneDigits));

          if (!haystack.includes(q) && !phoneHit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'admin_verified' ? -1 : 1;
        if (b.verifiedLevel !== a.verifiedLevel) return b.verifiedLevel - a.verifiedLevel;
        return b.ratingAvg - a.ratingAvg;
      });
  }, [
    drivers,
    query,
    selectedGov,
    fromGov,
    toGov,
    firstStop,
    lastStop,
    vehicleType,
    carrier,
    verifiedLevel,
    favoritesOnly,
    favoriteSet,
  ]);

  const groupedByGovernorate = useMemo(() => {
    const map = new Map<string, PublicDriver[]>();
    for (const d of filteredDrivers) {
      const gov = d.routes[0]?.fromGov || 'محافظات أخرى';
      const arr = map.get(gov) || [];
      arr.push(d);
      map.set(gov, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [filteredDrivers]);

  const toggleFavorite = async (driverId: string) => {
    const db = getLocalDb();
    if (!db) return;
    if (favoriteSet.has(driverId)) {
      await db.favorites.delete(driverId);
      showToast('تمت إزالة الرقم من المفضلة.', 'info');
    } else {
      await db.favorites.put({ driverId, addedAt: new Date().toISOString() });
      showToast('تم حفظ الرقم في المفضلة للوصول السريع بدون نت.', 'success');
    }
  };

  const copyPhone = async (driver: PublicDriver) => {
    try {
      await navigator.clipboard.writeText(driver.normalizedPhone);
      showToast(`تم نسخ الرقم ${driver.normalizedPhone}`, 'success');
    } catch {
      showToast(`الرقم: ${driver.normalizedPhone}`, 'info');
    }
  };

  const swapLocations = () => {
    setFromGov(toGov);
    setToGov(fromGov);
  };

  const clearFilters = () => {
    setQuery('');
    setSelectedGov('');
    setFromGov('');
    setToGov('');
    setFirstStop('');
    setLastStop('');
    setVehicleType('');
    setCarrier('');
    setVerifiedLevel('');
    setFavoritesOnly(false);
  };

  const hasActiveFilters = Boolean(
    query ||
      selectedGov ||
      fromGov ||
      toGov ||
      firstStop ||
      lastStop ||
      vehicleType ||
      carrier ||
      verifiedLevel ||
      favoritesOnly
  );

  const renderDriverCard = (driver: PublicDriver) => {
    const isFav = favoriteSet.has(driver.id);
    const isAdminVerified = driver.status === 'admin_verified';
    const primaryRoute = driver.routes[0];

    return (
      <article
        key={driver.id}
        className="masar-card p-4 sm:p-5 flex flex-col gap-3.5 hover:border-tealbrand-200 transition"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  isAdminVerified
                    ? 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200'
                    : 'bg-sand-100 text-ink-700 border-sand-300'
                }`}
              >
                {isAdminVerified ? (
                  <BadgeCheck className="w-3.5 h-3.5" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                {isAdminVerified ? 'موثق من الإدارة' : 'موثق بالمراجعة'}
              </span>
              <span className="inline-flex items-center rounded-full border border-ochre-200 bg-ochre-50 px-2 py-0.5 text-[11px] font-semibold text-ochre-700">
                مستوى {driver.verifiedLevel}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${carrierBadgeClass(driver.carrier)}`}
              >
                {driver.carrier}
              </span>
            </div>

            <h2 className="text-base font-bold text-ink-900 dark:text-white truncate">
              {driver.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500 dark:text-blue-200/70 mt-1">
              <span className="inline-flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-tealbrand-600" />
                {driver.vehicleType}
                {driver.vehicleModel ? ` (${driver.vehicleModel})` : ''}
              </span>
              {driver.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-ochre-700 font-semibold tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-ochre-500 text-ochre-500" />
                  {driver.ratingAvg.toFixed(1)} ({driver.ratingCount})
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleFavorite(driver.id)}
            aria-label={isFav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
            className="neu-icon-btn w-9 h-9 shrink-0"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-600 text-rose-600' : 'text-ink-400'}`} />
          </button>
        </div>

        {/* First Departure Point & Last Stop strip */}
        <div className="rounded-2xl bg-sand-100/90 dark:bg-blue-950/50 border border-white/80 dark:border-blue-800/40 px-3 py-2 text-xs flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-ink-700 dark:text-blue-100 font-semibold">
            <MapPin className="w-3.5 h-3.5 text-tealbrand-600 shrink-0" />
            أول نقطة انطلاق: {driver.station || primaryRoute?.fromGov || 'غير محددة'}
          </span>
          {primaryRoute && (
            <span className="inline-flex items-center gap-1.5 text-ink-500 dark:text-blue-200/80 font-medium">
              <Navigation className="w-3.5 h-3.5 text-ochre-600 shrink-0" />
              آخر موقف: {primaryRoute.toGov}
            </span>
          )}
        </div>

        {driver.notes && (
          <p className="text-xs text-ink-500 dark:text-blue-200/70 leading-relaxed line-clamp-2">
            {driver.notes}
          </p>
        )}

        {/* Route Chips */}
        {driver.routes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {driver.routes.map((r, i) => (
              <span
                key={`${driver.id}-r-${i}`}
                className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-blue-950/70 border border-sand-200 dark:border-blue-800/50 px-2.5 py-1 text-xs font-semibold text-ink-900 dark:text-blue-100"
              >
                <span>{r.fromGov}</span>
                <span className="text-tealbrand-600">←</span>
                <span>{r.toGov}</span>
              </span>
            ))}
          </div>
        )}

        {/* Phone Display & Utility Row */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-sand-200 dark:border-blue-900/50">
          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              className="text-sm font-bold tracking-wide text-ink-900 dark:text-white tabular-nums"
            >
              {driver.normalizedPhone.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}
            </span>
            <button
              type="button"
              onClick={() => void copyPhone(driver)}
              title="نسخ الرقم"
              className="inline-flex items-center gap-1 rounded-full bg-sand-100 dark:bg-blue-950 hover:bg-sand-200 px-2.5 py-1 text-[11px] font-semibold text-ink-700 dark:text-blue-200 transition"
            >
              <Copy className="w-3 h-3" />
              نسخ
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setReviewingDriver(driver)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-tealbrand-700 dark:text-blue-300 hover:underline transition"
            >
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              تقييم وتعليقات
            </button>
            <button
              type="button"
              onClick={() => setReportingDriver(driver)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-400 hover:text-ochre-700 transition"
            >
              <Flag className="w-3 h-3" />
              إبلاغ
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <a
            href={`tel:+967${driver.normalizedPhone}`}
            className="neu-btn-primary py-2.5 px-3 text-xs"
          >
            <Phone className="w-3.5 h-3.5" />
            اتصال
          </a>
          <a
            href={`https://wa.me/967${driver.normalizedPhone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-bold shadow-sm transition"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            واتساب
          </a>
          <button
            type="button"
            onClick={() => setBookingDriver(driver)}
            className="neu-btn-secondary py-2.5 px-3 text-xs"
          >
            <CalendarCheck className="w-3.5 h-3.5 text-tealbrand-600" />
            حجز سريع
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Compact Hero & Search Console */}
      <section className="rounded-3xl bg-gradient-to-l from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white p-5 sm:p-7 shadow-[0_14px_34px_-10px_rgba(37,99,235,0.45)] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-white/10 pointer-events-none"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              دليل السفر والمواصلات الموثق في اليمن
            </h1>
            <p className="text-blue-100 text-sm sm:text-base mt-1.5 leading-relaxed">
              اختر محافظتك، حدد أول نقطة انطلاق وآخر موقف، أو اطلب مشواراً خاصاً وتوصيل باص مخصص
              داخل مدينتك.
            </p>
          </div>
          <Link
            href="/rides"
            id="hero-rides-link"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#1D4ED8] hover:bg-blue-50 px-5 py-2.5 text-sm font-extrabold shadow-md shrink-0 transition"
          >
            <Car className="w-4 h-4" />
            <span>المشاوير والتوصيلات الداخلية</span>
          </Link>
        </div>

        {/* Route & Search Panel */}
        <div className="relative z-10 mt-5 bg-white/95 dark:bg-[#0F1936]/95 rounded-2xl p-3 sm:p-4 text-ink-900 dark:text-white shadow-lg space-y-3">
          {/* Quick Governorate Selector Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedGov('')}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                selectedGov === ''
                  ? 'bg-tealbrand-600 text-white shadow-sm'
                  : 'bg-sand-100 dark:bg-blue-950/70 text-ink-700 dark:text-blue-200 hover:bg-sand-200'
              }`}
            >
              كل المحافظات
            </button>
            {QUICK_GOVS.map((gov) => (
              <button
                key={gov}
                type="button"
                onClick={() => setSelectedGov(selectedGov === gov ? '' : gov)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  selectedGov === gov
                    ? 'bg-tealbrand-600 text-white shadow-sm'
                    : 'bg-sand-100 dark:bg-blue-950/70 text-ink-700 dark:text-blue-200 hover:bg-sand-200'
                }`}
              >
                {gov}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-ink-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="directory-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالاسم، رقم الهاتف، الفرزة، أو خط السير..."
              className="masar-input pr-10 pl-9"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="مسح البحث"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-900"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* From / To Governorates */}
          <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
            <select
              id="filter-from-gov"
              value={fromGov}
              onChange={(e) => setFromGov(e.target.value)}
              aria-label="من محافظة"
              className="masar-input py-2.5"
            >
              <option value="">من: كل المحافظات</option>
              {YEMEN_GOVERNORATES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={swapLocations}
              aria-label="تبديل الانطلاق والوصول"
              className="neu-icon-btn w-10 h-10 text-tealbrand-600"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
            <select
              id="filter-to-gov"
              value={toGov}
              onChange={(e) => setToGov(e.target.value)}
              aria-label="إلى محافظة"
              className="masar-input py-2.5"
            >
              <option value="">إلى: كل الوجهات</option>
              {ALL_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* First Departure Point & Last Stop Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <MapPin className="w-4 h-4 text-tealbrand-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="filter-first-stop"
                list="first-stops-list"
                value={firstStop}
                onChange={(e) => setFirstStop(e.target.value)}
                placeholder="أول نقطة انطلاق (الفرزة / نقطة البداية)..."
                className="masar-input pr-10 py-2 text-xs"
              />
              <datalist id="first-stops-list">
                {availableFirstStops.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="relative">
              <Navigation className="w-4 h-4 text-ochre-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="filter-last-stop"
                list="last-stops-list"
                value={lastStop}
                onChange={(e) => setLastStop(e.target.value)}
                placeholder="آخر موقف (نقطة الوصول / النهاية)..."
                className="masar-input pr-10 py-2 text-xs"
              />
              <datalist id="last-stops-list">
                {availableLastStops.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="btn-group-by-gov"
                onClick={() => setGroupByGov((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  groupByGov
                    ? 'bg-tealbrand-600 border-tealbrand-600 text-white'
                    : 'bg-sand-50 dark:bg-blue-950/60 border-sand-300 dark:border-blue-800/60 text-ink-700 dark:text-blue-100 hover:bg-sand-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                فرز حسب المحافظات
              </button>

              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  showFilters || vehicleType || carrier || verifiedLevel
                    ? 'bg-tealbrand-50 border-tealbrand-200 text-tealbrand-700'
                    : 'bg-sand-50 dark:bg-blue-950/60 border-sand-300 dark:border-blue-800/60 text-ink-700 dark:text-blue-100 hover:bg-sand-100'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                تصفية متقدمة
              </button>

              <button
                type="button"
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  favoritesOnly
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-sand-50 dark:bg-blue-950/60 border-sand-300 dark:border-blue-800/60 text-ink-700 dark:text-blue-100 hover:bg-sand-100'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-rose-600 text-rose-600' : ''}`} />
                المفضلة ({favoriteSet.size})
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-bold text-ink-500 hover:text-red-600 px-2 py-1"
                >
                  إعادة ضبط
                </button>
              )}
            </div>

            <div className="text-xs font-semibold text-ink-500 dark:text-blue-200/70 tabular-nums">
              النتائج: {filteredDrivers.length} من {driversCount}
            </div>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-sand-200 dark:border-blue-900/50">
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                aria-label="نوع المركبة"
                className="masar-input py-2 text-xs"
              >
                <option value="">كل المركبات والمكاتب</option>
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>

              <select
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                aria-label="الشبكة"
                className="masar-input py-2 text-xs"
              >
                <option value="">كل الشبكات اليمنية</option>
                {CARRIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={verifiedLevel}
                onChange={(e) => setVerifiedLevel(e.target.value)}
                aria-label="مستوى التوثيق"
                className="masar-input py-2 text-xs"
              >
                <option value="">كل مستويات التوثيق</option>
                <option value="3">المستوى 3 — مكتب / شركة معتمدة</option>
                <option value="2">المستوى 2 — سائق موثق</option>
                <option value="1">المستوى 1 — رقم موثق</option>
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Drivers Grid or Grouped by Governorate */}
      {drivers === undefined || (drivers.length === 0 && isSyncing) ? (
        <div className="masar-card p-10 text-center text-sm text-ink-500">
          جارٍ تحميل الدليل وحفظه على جهازك للعمل بدون إنترنت...
        </div>
      ) : filteredDrivers.length === 0 ? (
        <div className="masar-card p-10 text-center space-y-3">
          <p className="text-base font-bold text-ink-900 dark:text-white">
            {driversCount === 0
              ? 'لا توجد أرقام محفوظة محلياً بعد'
              : 'لا توجد نتائج مطابقة لخيارات البحث الحالية'}
          </p>
          <p className="text-sm text-ink-500">
            {driversCount === 0
              ? 'اضغط زر المزامنة أعلاه لتحميل أحدث الأرقام والتسعيرة إلى جهازك.'
              : 'جرّب تغيير المحافظة أو نقطة الانطلاق، أو أضف سائقاً تعرفه على هذا الخط.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {driversCount === 0 ? (
              <button type="button" onClick={() => void syncNow(true)} className="masar-btn-primary">
                مزامنة الدليل الآن
              </button>
            ) : (
              <button type="button" onClick={clearFilters} className="masar-btn-secondary">
                عرض كل الأرقام
              </button>
            )}
            <Link href="/add" className="masar-btn-primary">
              <PlusCircle className="w-4 h-4" />
              إضافة رقم
            </Link>
          </div>
        </div>
      ) : groupByGov ? (
        <div className="space-y-6">
          {groupedByGovernorate.map(([govName, govDrivers]) => (
            <section key={govName} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-lg font-extrabold text-ink-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-tealbrand-600" />
                  <span>محافظة {govName}</span>
                </h2>
                <span className="rounded-full bg-tealbrand-50 dark:bg-blue-950 text-tealbrand-700 dark:text-blue-200 border border-tealbrand-200 dark:border-blue-800 px-3 py-0.5 text-xs font-bold tabular-nums">
                  {govDrivers.length} رقم
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {govDrivers.map(renderDriverCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDrivers.map(renderDriverCard)}
        </section>
      )}

      {bookingDriver && (
        <BookingModal driver={bookingDriver} onClose={() => setBookingDriver(null)} />
      )}
      {reportingDriver && (
        <ReportModal driver={reportingDriver} onClose={() => setReportingDriver(null)} />
      )}
      {reviewingDriver && (
        <ReviewsModal driver={reviewingDriver} onClose={() => setReviewingDriver(null)} />
      )}
    </div>
  );
}
