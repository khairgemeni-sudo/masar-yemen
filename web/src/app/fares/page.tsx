'use client';

import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Calculator, Globe, Info, Search } from 'lucide-react';
import { getLocalDb } from '@/lib/offline/db';
import { CURRENCY_META, formatMoney, type CurrencyType } from '@/lib/constants';

export default function FaresPage() {
  const fares = useLiveQuery(async () => {
    const db = getLocalDb();
    if (!db) return [];
    return db.fares.toArray();
  }, []);

  const [selectedFareId, setSelectedFareId] = useState<string>('');
  const [serviceType, setServiceType] = useState<'busPrice' | 'carPrice' | 'privatePrice'>('carPrice');
  const [passengers, setPassengers] = useState(1);
  const [currencyFilter, setCurrencyFilter] = useState<'' | CurrencyType>('');
  const [search, setSearch] = useState('');

  const list = fares || [];
  const activeFare =
    list.find((f) => f.id === selectedFareId) || (list.length > 0 ? list[0] : undefined);

  const totalCost = useMemo(() => {
    if (!activeFare) return 0;
    if (serviceType === 'privatePrice') return activeFare.privatePrice;
    return activeFare[serviceType] * Math.max(1, passengers);
  }, [activeFare, serviceType, passengers]);

  const filteredFares = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((f) => {
      if (currencyFilter && f.currencyType !== currencyFilter) return false;
      if (q && !`${f.fromGov} ${f.toGov} ${f.sourceNote || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [list, currencyFilter, search]);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-ink-900">التسعيرة وحاسبة الأجرة الفورية</h1>
        <p className="text-sm text-ink-500">
          تعمل الحاسبة وجدول الأسعار بالكامل بدون إنترنت من بيانات جهازك مع التوضيح الإلزامي للعملة
          (طبعة عدن / طبعة صنعاء / ريال سعودي).
        </p>
      </div>

      {/* Offline Fare Calculator */}
      <section className="masar-card p-5 sm:p-6 bg-white border-tealbrand-200 space-y-5">
        <div className="flex items-center gap-2 text-tealbrand-700 font-bold text-base">
          <Calculator className="w-5 h-5" />
          <h2>حاسبة الأجرة السريعة</h2>
        </div>

        {!activeFare ? (
          <p className="text-sm text-ink-500">
            لا توجد تسعيرات محفوظة بعد — اضغط زر المزامنة في الشريط العلوي لتحميل جدول الأسعار.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-5 items-center">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-ink-700 mb-1.5">
                  اختر خط السير والعملة
                </label>
                <select
                  id="calc-route-select"
                  value={activeFare.id}
                  onChange={(e) => setSelectedFareId(e.target.value)}
                  className="masar-input"
                >
                  {list.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.fromGov} ← {f.toGov} ({CURRENCY_META[f.currencyType].short})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink-700 mb-1.5">
                  نوع الرحلة / المقعد
                </label>
                <select
                  id="calc-service-select"
                  value={serviceType}
                  onChange={(e) =>
                    setServiceType(e.target.value as 'busPrice' | 'carPrice' | 'privatePrice')
                  }
                  className="masar-input"
                >
                  <option value="busPrice">مقعد باص ({formatMoney(activeFare.busPrice)})</option>
                  <option value="carPrice">مقعد صالون ({formatMoney(activeFare.carPrice)})</option>
                  <option value="privatePrice">
                    مشوار خاص كامل ({formatMoney(activeFare.privatePrice)})
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1.5">
                  عدد الركاب
                </label>
                <input
                  id="calc-passengers-input"
                  type="number"
                  min={1}
                  max={20}
                  disabled={serviceType === 'privatePrice'}
                  value={serviceType === 'privatePrice' ? 1 : passengers}
                  onChange={(e) => setPassengers(Math.max(1, Number(e.target.value) || 1))}
                  className="masar-input tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-tealbrand-700 text-white p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-tealbrand-100">
                <span>الأجرة التقديرية الإجمالية</span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white">
                  {CURRENCY_META[activeFare.currencyType].short}
                </span>
              </div>
              <div className="text-3xl font-bold tabular-nums" id="calc-total-output">
                {formatMoney(totalCost)}{' '}
                <span className="text-base font-medium text-tealbrand-100">
                  {CURRENCY_META[activeFare.currencyType].unit}
                </span>
              </div>
              {activeFare.sourceNote && (
                <p className="text-[11px] text-tealbrand-100 flex items-start gap-1.5 pt-1">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{activeFare.sourceNote}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Fares Table Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن خط (مثال: تعز، عدن، الرياض)..."
            className="masar-input pr-10"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { value: '', label: 'الكل' },
              { value: 'YER_ADEN', label: 'طبعة عدن' },
              { value: 'YER_SANAA', label: 'طبعة صنعاء' },
              { value: 'SAR', label: 'ريال سعودي' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              onClick={() => setCurrencyFilter(tab.value)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                currencyFilter === tab.value
                  ? 'bg-tealbrand-600 text-white border-tealbrand-600'
                  : 'bg-white text-ink-700 border-sand-300 hover:bg-sand-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Table */}
      <div className="masar-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-sand-100 border-b border-sand-300 text-xs font-bold text-ink-700">
              <tr>
                <th className="py-3.5 px-4">خط السير</th>
                <th className="py-3.5 px-3">مقعد باص</th>
                <th className="py-3.5 px-3">مقعد صالون</th>
                <th className="py-3.5 px-3">مشوار خاص</th>
                <th className="py-3.5 px-3">العملة</th>
                <th className="py-3.5 px-4">المصدر / آخر تحديث</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {filteredFares.map((f) => {
                const cMeta = CURRENCY_META[f.currencyType];
                return (
                  <tr
                    key={f.id}
                    className="hover:bg-sand-50 transition cursor-pointer"
                    onClick={() => setSelectedFareId(f.id)}
                  >
                    <td className="py-3.5 px-4 font-bold text-ink-900 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {f.isInternational && <Globe className="w-3.5 h-3.5 text-emerald-600" />}
                        {f.fromGov} <span className="text-tealbrand-600">←</span> {f.toGov}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums font-medium">{formatMoney(f.busPrice)}</td>
                    <td className="py-3.5 px-3 tabular-nums font-semibold text-tealbrand-700">
                      {formatMoney(f.carPrice)}
                    </td>
                    <td className="py-3.5 px-3 tabular-nums font-medium">
                      {formatMoney(f.privatePrice)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cMeta.badgeClass}`}
                      >
                        {cMeta.short}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-500 min-w-[200px]">
                      <div>{f.sourceNote || 'تسعيرة استرشادية'}</div>
                      <div className="text-[11px] text-ink-400 tabular-nums mt-0.5">
                        تحديث: {new Date(f.updatedAt).toLocaleDateString('ar-YE')}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredFares.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-ink-500">
                    لا توجد تسعيرات مطابقة لبحثك.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
