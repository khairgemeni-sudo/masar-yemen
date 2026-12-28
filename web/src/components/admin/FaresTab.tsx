'use client';

import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiFetch, type PublicFare } from '@/lib/api';
import { ALL_LOCATIONS, CURRENCY_META, formatMoney, type CurrencyType } from '@/lib/constants';
import { useOffline } from '@/components/OfflineProvider';

interface FaresTabProps {
  token: string;
  fares: PublicFare[];
  onRefresh: () => Promise<void>;
}

export function FaresTab({ token, fares, onRefresh }: FaresTabProps) {
  const { showToast, syncNow } = useOffline();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fromGov, setFromGov] = useState('تعز');
  const [toGov, setToGov] = useState('عدن');
  const [busPrice, setBusPrice] = useState('12000');
  const [carPrice, setCarPrice] = useState('20000');
  const [privatePrice, setPrivatePrice] = useState('110000');
  const [currencyType, setCurrencyType] = useState<CurrencyType>('YER_ADEN');
  const [sourceNote, setSourceNote] = useState('');
  const [isInternational, setIsInternational] = useState(false);
  const [busy, setBusy] = useState(false);

  const startEdit = (f: PublicFare) => {
    setEditingId(f.id);
    setFromGov(f.fromGov);
    setToGov(f.toGov);
    setBusPrice(String(f.busPrice));
    setCarPrice(String(f.carPrice));
    setPrivatePrice(String(f.privatePrice));
    setCurrencyType(f.currencyType);
    setSourceNote(f.sourceNote || '');
    setIsInternational(f.isInternational);
  };

  const resetForm = () => {
    setEditingId(null);
    setFromGov('تعز');
    setToGov('عدن');
    setBusPrice('12000');
    setCarPrice('20000');
    setPrivatePrice('110000');
    setCurrencyType('YER_ADEN');
    setSourceNote('');
    setIsInternational(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        fromGov,
        toGov,
        busPrice: Number(busPrice) || 0,
        carPrice: Number(carPrice) || 0,
        privatePrice: Number(privatePrice) || 0,
        currencyType,
        sourceNote: sourceNote.trim() || null,
        isInternational,
      };
      if (editingId) {
        await apiFetch(`/api/v1/admin/fares/${editingId}`, {
          method: 'PUT',
          token,
          body: JSON.stringify(payload),
        });
        showToast('تم تحديث التسعيرة بنجاح.', 'success');
      } else {
        await apiFetch('/api/v1/admin/fares', {
          method: 'POST',
          token,
          body: JSON.stringify(payload),
        });
        showToast('تم حفظ التسعيرة الجديدة بنجاح.', 'success');
      }
      resetForm();
      await onRefresh();
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التسعيرة', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/v1/admin/fares/${id}`, { method: 'DELETE', token });
      showToast('تم حذف التسعيرة.', 'info');
      await onRefresh();
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="masar-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink-900">
            {editingId ? 'تعديل تسعيرة قائمة' : 'إضافة / تحديث تسعيرة خط'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-ink-500 hover:text-ink-900">
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">من</label>
            <select value={fromGov} onChange={(e) => setFromGov(e.target.value)} className="masar-input">
              {ALL_LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">إلى</label>
            <select value={toGov} onChange={(e) => setToGov(e.target.value)} className="masar-input">
              {ALL_LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">العملة (إلزامي)</label>
            <select
              value={currencyType}
              onChange={(e) => setCurrencyType(e.target.value as CurrencyType)}
              className="masar-input"
            >
              <option value="YER_ADEN">ريال يمني (طبعة عدن)</option>
              <option value="YER_SANAA">ريال يمني (طبعة صنعاء)</option>
              <option value="SAR">ريال سعودي</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">مقعد باص</label>
            <input
              type="number"
              min={0}
              required
              value={busPrice}
              onChange={(e) => setBusPrice(e.target.value)}
              className="masar-input tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">مقعد صالون</label>
            <input
              type="number"
              min={0}
              required
              value={carPrice}
              onChange={(e) => setCarPrice(e.target.value)}
              className="masar-input tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">مشوار خاص</label>
            <input
              type="number"
              min={0}
              required
              value={privatePrice}
              onChange={(e) => setPrivatePrice(e.target.value)}
              className="masar-input tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-center">
          <input
            type="text"
            value={sourceNote}
            onChange={(e) => setSourceNote(e.target.value)}
            placeholder="ملاحظة المصدر (مثال: تسعيرة فرزة باب الكبير - طبعة عدن)"
            className="masar-input"
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 whitespace-nowrap cursor-pointer">
            <input
              type="checkbox"
              checked={isInternational}
              onChange={(e) => setIsInternational(e.target.checked)}
              className="w-4 h-4 accent-tealbrand-600"
            />
            خط دولي
          </label>
        </div>

        <button type="submit" disabled={busy} className="masar-btn-primary">
          <Plus className="w-4 h-4" />
          {busy ? 'جارٍ الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة / تحديث التسعيرة'}
        </button>
      </form>

      <div className="masar-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-sand-100 border-b border-sand-300 font-bold text-ink-700">
              <tr>
                <th className="py-3 px-4">الخط</th>
                <th className="py-3 px-3">باص</th>
                <th className="py-3 px-3">صالون</th>
                <th className="py-3 px-3">خاص</th>
                <th className="py-3 px-3">العملة</th>
                <th className="py-3 px-3">تحديث</th>
                <th className="py-3 px-4">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {fares.map((f) => (
                <tr key={f.id} className="hover:bg-sand-50">
                  <td className="py-3 px-4 font-bold text-ink-900 whitespace-nowrap">
                    {f.fromGov} ← {f.toGov}
                  </td>
                  <td className="py-3 px-3 tabular-nums">{formatMoney(f.busPrice)}</td>
                  <td className="py-3 px-3 tabular-nums">{formatMoney(f.carPrice)}</td>
                  <td className="py-3 px-3 tabular-nums">{formatMoney(f.privatePrice)}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${CURRENCY_META[f.currencyType].badgeClass}`}
                    >
                      {CURRENCY_META[f.currencyType].short}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-ink-500 tabular-nums whitespace-nowrap">
                    {new Date(f.updatedAt).toLocaleDateString('ar-YE')}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(f)}
                        className="p-1.5 rounded-lg border border-sand-300 hover:bg-sand-100"
                        title="تعديل"
                      >
                        <Pencil className="w-3.5 h-3.5 text-tealbrand-700" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(f.id)}
                        className="p-1.5 rounded-lg border border-sand-300 hover:bg-red-50"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
