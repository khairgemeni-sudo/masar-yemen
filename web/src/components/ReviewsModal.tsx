'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, Star, X } from 'lucide-react';
import { apiFetch, ApiError, type PublicDriver } from '@/lib/api';
import { normalizeYemenPhone } from '@/lib/phone';
import { useAuth } from './AuthProvider';
import { useOffline } from './OfflineProvider';

interface PublicReview {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  tripDate: string;
  tripRoute: string;
  createdAt: string;
  verifiedTrip: boolean;
}

interface ReviewsModalProps {
  driver: PublicDriver;
  onClose: () => void;
}

export function ReviewsModal({ driver, onClose }: ReviewsModalProps) {
  const { user } = useAuth();
  const { showToast } = useOffline();

  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [loading, setLoading] = useState(true);

  // New review form
  const [rating, setRating] = useState(5);
  const [reviewerName, setReviewerName] = useState(user?.name || '');
  const [reviewerPhone, setReviewerPhone] = useState(user?.phone || '');
  const [tripDate, setTripDate] = useState(new Date().toISOString().slice(0, 10));
  const [tripRoute, setTripRoute] = useState(
    driver.routes[0] ? `${driver.routes[0].fromGov} ← ${driver.routes[0].toGov}` : ''
  );
  const [bookingProof, setBookingProof] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ reviews: PublicReview[] }>(`/api/v1/drivers/${driver.id}/reviews`)
      .then((res) => setReviews(res.reviews))
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  }, [driver.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const norm = normalizeYemenPhone(reviewerPhone);
    if (!norm.valid || !norm.normalized) {
      setError(norm.error || 'رقم الهاتف غير صالح للتحقق');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/v1/drivers/${driver.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          reviewerName: reviewerName.trim(),
          reviewerPhone: norm.normalized,
          rating,
          comment: comment.trim(),
          tripDate,
          tripRoute: tripRoute.trim(),
          bookingProof: bookingProof.trim(),
        }),
      });
      setSuccess(res.message);
      showToast('تم إرسال تقييمك للمراجعة والتحقق.', 'success');
      setBookingProof('');
      setComment('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إرسال التقييم حالياً');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 p-0 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl masar-card rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-sand-200 dark:border-blue-900/50 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-ink-900 dark:text-white">
              تقييمات وتعليقات — {driver.name}
            </h2>
            <p className="text-xs text-ink-500 dark:text-blue-200/70 mt-0.5">
              المعدل الحالي: {driver.ratingAvg.toFixed(1)} من 5 ({driver.ratingCount} تقييم)
            </p>
          </div>
          <button type="button" onClick={onClose} className="neu-icon-btn w-9 h-9">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Anti-Abuse Fairness Criteria Box */}
          <div className="rounded-2xl bg-tealbrand-50/90 dark:bg-blue-950/60 border border-tealbrand-200 dark:border-blue-800/50 p-3.5 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-extrabold text-tealbrand-700 dark:text-blue-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>معايير التحقق لمنع التقييمات الكيدية أو الوهمية</span>
            </div>
            <ul className="list-disc list-inside text-ink-700 dark:text-blue-100/85 space-y-0.5 leading-relaxed">
              <li>يُمنع تقييم السائق لنفسه أو تكرار التقييم من نفس الرقم خلال 30 يوماً.</li>
              <li>إلزامية ذكر تاريخ الرحلة، خط السير، وتفصيل التحقق (وقت الانطلاق أو الموقف).</li>
              <li>تخضع جميع التقييمات لمراجعة الإدارة قبل احتسابها حمايةً للسائق الجيد والمسافر.</li>
            </ul>
          </div>

          {/* Add Verified Review Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <h3 className="text-sm font-extrabold text-ink-900 dark:text-white">أضف تقييمك الموثق</h3>

            {success && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{success}</span>
              </div>
            )}
            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">
                {error}
              </div>
            )}

            {/* Star Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-ink-700 dark:text-blue-100">التقييم:</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className="p-1 transition hover:scale-110"
                    aria-label={`${s} نجوم`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        s <= rating ? 'fill-amber-400 text-amber-500' : 'text-ink-400/40'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold text-ochre-700">{rating} / 5</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="اسمك *"
                className="masar-input py-2 text-xs"
              />
              <input
                type="tel"
                dir="ltr"
                required
                value={reviewerPhone}
                onChange={(e) => setReviewerPhone(e.target.value)}
                placeholder="رقمك للتحقق (سري لا يظهر للعامة) *"
                className="masar-input py-2 text-xs text-left tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
                className="masar-input py-2 text-xs"
              />
              <input
                type="text"
                required
                value={tripRoute}
                onChange={(e) => setTripRoute(e.target.value)}
                placeholder="خط السير (مثال: تعز ← عدن) *"
                className="masar-input py-2 text-xs"
              />
            </div>

            <input
              type="text"
              required
              minLength={5}
              value={bookingProof}
              onChange={(e) => setBookingProof(e.target.value)}
              placeholder="تفصيل التحقق من الرحلة (وقت الانطلاق، الفرزة، أو نقطة الركوب) *"
              className="masar-input py-2 text-xs"
            />

            <textarea
              rows={2}
              required
              minLength={10}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="اكتب تجربتك بموضوعية (الالتزام بالموعد، الأمان، التعامل، التسعيرة)..."
              className="masar-input py-2 text-xs"
            />

            <button type="submit" disabled={submitting} className="neu-btn-primary w-full py-2.5 text-xs">
              {submitting ? 'جارٍ الإرسال...' : 'إرسال التقييم للتحقق والمراجعة'}
            </button>
          </form>

          {/* Approved Reviews List */}
          <div className="space-y-2.5 pt-2 border-t border-sand-200 dark:border-blue-900/50">
            <h3 className="text-sm font-extrabold text-ink-900 dark:text-white">
              التعليقات المعتمدة ({reviews.length})
            </h3>
            {loading ? (
              <p className="text-xs text-ink-500">جارٍ تحميل التعليقات...</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-ink-500">
                لا توجد تعليقات معتمدة بعد — كن أول من يشارك تجربته الموثقة مع هذا السائق.
              </p>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl bg-sand-100/80 dark:bg-blue-950/50 border border-white/80 dark:border-blue-800/40 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink-900 dark:text-white">{rev.reviewerName}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-tealbrand-50 text-tealbrand-700 px-2 py-0.5 text-[10px] font-bold">
                        <ShieldCheck className="w-3 h-3" />
                        رحلة موثقة
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-500 font-bold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <span>{rev.rating}</span>
                    </div>
                  </div>
                  <p className="text-ink-700 dark:text-blue-100 leading-relaxed">{rev.comment}</p>
                  <div className="text-[11px] text-ink-500 dark:text-blue-300/70">
                    {rev.tripRoute} • تاريخ الرحلة: {rev.tripDate}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
