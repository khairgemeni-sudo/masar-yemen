'use client';

import React, { useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { YEMEN_GOVERNORATES } from '@/lib/constants';
import { useOffline } from '@/components/OfflineProvider';

export interface PrivateContactItem {
  id: string;
  name: string;
  normalizedPhone: string;
  carrier: string;
  roleTitle: string;
  governorate: string;
  station: string | null;
  notes: string | null;
  createdAt: string;
}

interface PrivateContactsTabProps {
  token: string;
  contacts: PrivateContactItem[];
  onRefresh: () => Promise<void>;
}

export function PrivateContactsTab({ token, contacts, onRefresh }: PrivateContactsTabProps) {
  const { showToast } = useOffline();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleTitle, setRoleTitle] = useState('مندوب فرزة');
  const [governorate, setGovernorate] = useState('صنعاء');
  const [station, setStation] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/v1/admin/private-contacts', {
        method: 'POST',
        token,
        body: JSON.stringify({
          name,
          phone,
          roleTitle,
          governorate,
          station: station.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      showToast(res.message, 'success');
      setName('');
      setPhone('');
      setStation('');
      setNotes('');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الإضافة', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/v1/admin/private-contacts/${id}`, { method: 'DELETE', token });
      showToast('تم الحذف من دليل الإدارة الخاص.', 'info');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-ink-900 text-white p-4 flex items-center gap-3 text-xs">
        <Lock className="w-5 h-5 text-amber-400 shrink-0" />
        <p>
          <strong>قسم سري مخصص لمدير النظام فقط:</strong> الأشخاص المضافون هنا لا يظهرون في الدليل
          العام ولا في المزامنة ولا يستطيع أي مستخدم عادي أو مشرف الاطلاع عليهم أو إضافتهم.
        </p>
      </div>

      <form onSubmit={handleAdd} className="masar-card p-5 space-y-3.5">
        <h2 className="text-base font-extrabold text-ink-900 dark:text-white">
          إضافة شخص خاص / مندوب فرزة / دليل معتمد (سري)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="الاسم الكامل *"
            className="masar-input text-xs"
          />
          <input
            type="tel"
            dir="ltr"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="رقم الهاتف اليمني *"
            className="masar-input text-xs text-left tabular-nums"
          />
          <select
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            className="masar-input text-xs"
          >
            <option value="مندوب فرزة">مندوب فرزة</option>
            <option value="دليل محافظة">دليل محافظة</option>
            <option value="شخصية خاصة / تنسيق">شخصية خاصة / تنسيق</option>
            <option value="ضمين معتمد">ضمين معتمد</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={governorate}
            onChange={(e) => setGovernorate(e.target.value)}
            className="masar-input text-xs"
          >
            {YEMEN_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={station}
            onChange={(e) => setStation(e.target.value)}
            placeholder="الفرزة / المنطقة (اختياري)"
            className="masar-input text-xs"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات سرية للإدارة"
            className="masar-input text-xs"
          />
        </div>

        <button type="submit" disabled={busy} className="neu-btn-primary py-2.5 text-xs">
          <Plus className="w-4 h-4" />
          {busy ? 'جارٍ الحفظ...' : 'إضافة إلى الدليل الخاص السري'}
        </button>
      </form>

      <div className="masar-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-sand-100 dark:bg-blue-950/60 border-b border-sand-300 font-bold text-ink-700 dark:text-blue-200">
              <tr>
                <th className="py-3 px-4">الاسم</th>
                <th className="py-3 px-3">الصفة</th>
                <th className="py-3 px-3">الرقم</th>
                <th className="py-3 px-3">المحافظة / الفرزة</th>
                <th className="py-3 px-3">ملاحظات</th>
                <th className="py-3 px-4">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200 dark:divide-blue-900/40">
              {contacts.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4 font-bold text-ink-900 dark:text-white">{c.name}</td>
                  <td className="py-3 px-3 font-semibold text-tealbrand-700">{c.roleTitle}</td>
                  <td className="py-3 px-3 font-mono tabular-nums" dir="ltr">
                    {c.normalizedPhone}
                  </td>
                  <td className="py-3 px-3">
                    {c.governorate} {c.station ? `— ${c.station}` : ''}
                  </td>
                  <td className="py-3 px-3 text-ink-500">{c.notes || '—'}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {contacts.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-500">
                    لا توجد جهات اتصال سرية مضافة بعد.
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
