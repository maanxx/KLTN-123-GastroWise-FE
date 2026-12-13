import { BadgeCheck, CircleDashed } from 'lucide-react';

import {
  formatGrams,
  formatNutritionNumber,
  PORTION_SOURCE_LABELS,
} from '@/lib/utils/nutritionDisplay';
import type {
  NutritionPortionResponse,
  NutritionPortionResult,
} from '@/lib/validation/schemas/nutrition.schema';

import { NutrientTable } from './NutrientTable';
import { TranslatedMessageList } from './TranslatedMessages';

/** Mô tả khẩu phần người dùng đã chọn, lấy từ dữ liệu AI trả về. */
export function describePortion(portion: NutritionPortionResult): string {
  if (portion.unit === 'size') return portion.size ? `Cỡ ${portion.size}` : 'Theo cỡ';
  if (portion.amount === null) return portion.unit === 'grams' ? 'Theo số gram' : 'Theo số phần';
  return portion.unit === 'grams'
    ? `${formatNutritionNumber(portion.amount)} g`
    : `${formatNutritionNumber(portion.amount)} phần`;
}

interface PortionResultViewProps {
  result: NutritionPortionResponse;
}

/**
 * Kết quả khẩu phần: chỉ có số khi món chính thức VÀ AI trả `nutrients`.
 * Còn lại báo chưa có số và lý do; không bao giờ lấy FNDDS để quy đổi theo khẩu phần.
 */
export function PortionResultView({ result }: PortionResultViewProps) {
  const portion = result.portion;

  if (result.official && portion.nutrients) {
    return (
      <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <h5 className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
          <BadgeCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Dinh dưỡng chính thức cho khẩu phần
        </h5>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Khẩu phần: {describePortion(portion)} · Khối lượng: {formatGrams(portion.grams)}
          {portion.portion_source && ` · ${PORTION_SOURCE_LABELS[portion.portion_source]}`}
        </p>
        <NutrientTable values={portion.nutrients} caption="Cho khẩu phần đã chọn" />
      </section>
    );
  }

  return (
    <section
      role="status"
      className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4 text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300"
    >
      <h5 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
        <CircleDashed className="h-4 w-4 text-slate-400" aria-hidden="true" />
        Chưa có số chính thức cho khẩu phần này
      </h5>
      <p className="mt-1 text-xs">Khẩu phần: {describePortion(portion)}</p>
      {portion.reason && <TranslatedMessageList messages={[portion.reason]} className="mt-2" />}
      {!result.official && (
        <p className="mt-2 text-xs">
          Món này chưa có dữ liệu dinh dưỡng chính thức nên GastroWise không tính số theo khẩu phần,
          kể cả từ giá trị tham chiếu FNDDS. Lý do chi tiết nằm ở phần trên.
        </p>
      )}
    </section>
  );
}
