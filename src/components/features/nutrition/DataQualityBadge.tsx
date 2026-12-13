import { BadgeCheck, BookOpen, CircleDashed } from 'lucide-react';

import { cn } from '@/lib/utils/cn';
import { DATA_QUALITY_DISPLAY } from '@/lib/utils/nutritionDisplay';
import type { NutritionDataQuality } from '@/lib/validation/schemas/nutrition.schema';

const TONE_CLASSES = {
  official:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  reference:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300',
  empty:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
} as const;

const TONE_ICONS = {
  official: BadgeCheck,
  reference: BookOpen,
  empty: CircleDashed,
} as const;

interface DataQualityBadgeProps {
  quality: NutritionDataQuality;
  className?: string;
}

/** Nhãn mức dữ liệu của món: chính thức / chỉ có tham chiếu / chưa có dữ liệu. */
export function DataQualityBadge({ quality, className }: DataQualityBadgeProps) {
  const display = DATA_QUALITY_DISPLAY[quality];
  const Icon = TONE_ICONS[display.tone];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        TONE_CLASSES[display.tone],
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {display.label}
    </span>
  );
}
