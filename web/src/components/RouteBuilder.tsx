'use client';

import React from 'react';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import { ALL_LOCATIONS } from '@/lib/constants';

export interface RouteDraft {
  fromGov: string;
  toGov: string;
}

interface RouteBuilderProps {
  routes: RouteDraft[];
  onChange: (routes: RouteDraft[]) => void;
  label?: string;
}

export function RouteBuilder({
  routes,
  onChange,
  label = 'خطوط السير (يمكن إضافة أكثر من خط لنفس الرقم)',
}: RouteBuilderProps) {
  const addRoute = () => {
    onChange([...routes, { fromGov: 'تعز', toGov: 'عدن' }]);
  };

  const removeRoute = (index: number) => {
    if (routes.length <= 1) return;
    onChange(routes.filter((_, i) => i !== index));
  };

  const updateRoute = (index: number, patch: Partial<RouteDraft>) => {
    onChange(routes.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-semibold text-ink-900">
          {label} <span className="text-red-600">*</span>
        </label>
        <button
          type="button"
          onClick={addRoute}
          className="inline-flex items-center gap-1 rounded-lg bg-tealbrand-50 hover:bg-tealbrand-100 text-tealbrand-700 px-2.5 py-1 text-xs font-semibold transition"
        >
          <Plus className="w-3.5 h-3.5" />
          إضافة خط
        </button>
      </div>

      <div className="space-y-2">
        {routes.map((route, idx) => (
          <div key={idx} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
            <select
              value={route.fromGov}
              onChange={(e) => updateRoute(idx, { fromGov: e.target.value })}
              className="masar-input py-2"
              aria-label="من محافظة"
            >
              {ALL_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <ArrowLeft className="w-4 h-4 text-ink-400 shrink-0" />
            <select
              value={route.toGov}
              onChange={(e) => updateRoute(idx, { toGov: e.target.value })}
              className="masar-input py-2"
              aria-label="إلى محافظة"
            >
              {ALL_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => removeRoute(idx)}
              disabled={routes.length <= 1}
              aria-label="حذف الخط"
              className="w-9 h-9 rounded-xl border border-sand-300 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 flex items-center justify-center text-ink-400 disabled:opacity-30 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
