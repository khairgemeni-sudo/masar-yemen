'use client';

import React, { useState } from 'react';
import { CheckCircle2, Star, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useOffline } from '@/components/OfflineProvider';

export interface AdminDriverReview {
  id: string;
  reviewerName: string;
  reviewerPhone: string;
  rating: number;
  comment: string;
  tripDate: string;
  tripRoute: string;
  bookingProof: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
  createdAt: string;
  driver: {
    id: string;
    name: string;
    normalizedPhone: string;
    ratingAvg: number;
    ratingCount: number;
  };
}

interface ReviewsTabProps {
  token: string;
  reviews: AdminDriverReview[];
  onRefresh: () => Promise<void>;
}

export function ReviewsTab({ token, reviews, onRefresh }: ReviewsTabProps) {
  const { showToast, syncNow } = useOffline();
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const decide = async (id: string, decision: 'approve' | 'reject') => {
    try {
      const res = await apiFetch<{ message: string }>(`/api/v1/admin/reviews/${id}/decision`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          decision,
          rejectionReason: reasons[id]?.trim() || undefined,
        }),
      });
      showToast(res.message, 'success');
      await onRefresh();
      await syncNow(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ القرار', 'error');
    }
  };

  if (reviews.length === 0) {
    return (
      <div className="masar-card p-10 text-center text-sm text-ink-500">
        لا توجد تقييمات سائقين بانتظار المراجعة حالياً.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {reviews.map((rev) => (
        <article key={rev.id} className="masar-card p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold border ${
                  rev.status === 'approved'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : rev.status === 'rejected'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-ochre-50 text-ochre-700 border-ochre-200'
                }`}
              >
                {rev.status === 'approved' ? 'معتمد' : rev.status === 'rejected' ? 'مرفوض' : 'بانتظار التحقق'}
              </span>
              <span className="font-extrabold text-ink-900 dark:text-white">
                السائق: {rev.driver.name} ({rev.driver.normalizedPhone})
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                <Star className="w-3.5 h-3.5 fill-amber-400" />
                {rev.rating} / 5
              </span>
            </div>
            <span className="text-ink-500 tabular-nums">
              {new Date(rev.createdAt).toLocaleString('ar-YE')}
            </span>
          </div>

          <div className="rounded-2xl bg-sand-100 dark:bg-blue-950/50 p-3.5 space-y-1">
            <p>
              <strong>المُقيّم (خاص):</strong> {rev.reviewerName} —{' '}
              <span dir="ltr" className="font-mono">{rev.reviewerPhone}</span>
            </p>
            <p>
              <strong>الرحلة والتاريخ:</strong> {rev.tripRoute} ({rev.tripDate})
            </p>
            <p>
              <strong>إثبات/تفصيل التحقق:</strong> {rev.bookingProof}
            </p>
            <p className="pt-1 text-ink-900 dark:text-white font-medium">«{rev.comment}»</p>
          </div>

          {rev.status === 'pending' && (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={reasons[rev.id] || ''}
                onChange={(e) => setReasons((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                placeholder="سبب الرفض (اختياري عند الرفض)..."
                className="masar-input py-2 text-xs flex-1"
              />
              <button
                type="button"
                onClick={() => void decide(rev.id, 'approve')}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 font-bold"
              >
                <CheckCircle2 className="w-4 h-4" />
                اعتماد التقييم
              </button>
              <button
                type="button"
                onClick={() => void decide(rev.id, 'reject')}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 font-bold"
              >
                <XCircle className="w-4 h-4" />
                رفض
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
