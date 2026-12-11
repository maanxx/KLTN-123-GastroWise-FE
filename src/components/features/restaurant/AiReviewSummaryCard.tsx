'use client';

import { Sparkles, ThumbsUp } from 'lucide-react';
import { motion } from 'framer-motion';

import { summarizeSentiment } from '@/lib/utils/restaurantDetail';

interface AiReviewSummaryCardProps {
  reviews: { aiSentimentLabel?: string | null }[];
}

/**
 * Sentiment shares from the AI labels stored on the reviews. Nothing is inferred from star
 * ratings and no generic "highlights" are invented: without labelled reviews the card is hidden.
 */
export function AiReviewSummaryCard({ reviews }: AiReviewSummaryCardProps) {
  const summary = summarizeSentiment(reviews ?? []);
  if (!summary) return null;
  const { labelled, total, positivePercent, neutralPercent, negativePercent } = summary;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative mb-8 overflow-hidden rounded-3xl border border-amber-200/60 bg-gradient-to-br from-amber-50/80 via-orange-50/40 to-amber-100/30 p-6 shadow-md backdrop-blur-md dark:border-amber-900/40 dark:from-amber-950/30 dark:via-orange-950/20 dark:to-slate-900"
    >
      {/* Decorative Glow */}
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-amber-400/20 blur-2xl dark:bg-amber-500/10" />

      {/* Header Badge */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-md shadow-orange-500/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
              AI Tổng Hợp Cảm Xúc Cộng Đồng
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                GastroWise AI
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Theo nhãn cảm xúc AI của {labelled}/{total} đánh giá đang hiển thị
            </p>
          </div>
        </div>
      </div>

      {/* Sentiment Progress Bar */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
            <ThumbsUp className="h-3.5 w-3.5" /> Hài lòng: {positivePercent}%
          </span>
          <span className="text-slate-500">Bình thường: {neutralPercent}%</span>
          {negativePercent > 0 && (
            <span className="text-rose-500">Cần cải thiện: {negativePercent}%</span>
          )}
        </div>
        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 dark:bg-slate-800">
          <div
            style={{ width: `${positivePercent}%` }}
            className="h-full rounded-l-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
          />
          <div
            style={{ width: `${neutralPercent}%` }}
            className="h-full bg-amber-400 transition-all duration-500"
          />
          <div
            style={{ width: `${negativePercent}%` }}
            className="h-full rounded-r-full bg-rose-500 transition-all duration-500"
          />
        </div>
      </div>

    </motion.div>
  );
}
