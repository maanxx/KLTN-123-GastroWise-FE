import { BadgeCheck, CircleDashed } from 'lucide-react';

import {
  formatGrams,
  formatNutrientValue,
  MATCH_QUALITY_LABELS,
  toContributionRows,
} from '@/lib/utils/nutritionDisplay';
import type {
  NutritionDishResponse,
  NutritionIngredientContribution,
} from '@/lib/validation/schemas/nutrition.schema';

import { NutrientTable } from './NutrientTable';
import { TranslatedMessageList } from './TranslatedMessages';

interface OfficialNutritionPanelProps {
  dish: NutritionDishResponse;
}

/**
 * Dữ liệu dinh dưỡng CHÍNH THỨC của món.
 * - `official = true`: hiển thị đúng số AI trả (trên 100 g, một khẩu phần, từng nguyên liệu).
 * - Còn lại: chỉ báo "Chưa có dữ liệu dinh dưỡng chính thức", không có ô số nào (Q164).
 * Không bao giờ lấy số tham chiếu FNDDS vào đây.
 */
export function OfficialNutritionPanel({ dish }: OfficialNutritionPanelProps) {
  const nutrition = dish.nutrition;

  if (!dish.official || nutrition.per_100g === null) {
    return (
      <section
        role="status"
        className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-5 dark:border-slate-700 dark:bg-slate-800/40"
      >
        <h4 className="flex items-center gap-2 font-heading text-base font-bold text-slate-800 dark:text-slate-100">
          <CircleDashed className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          Chưa có dữ liệu dinh dưỡng chính thức
        </h4>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          GastroWise chỉ hiển thị năng lượng (kcal) và các chất dinh dưỡng khi món có dữ liệu chính
          thức, tính từ công thức đã cân và nguồn dữ liệu đã xác minh. Món này chưa đủ điều kiện nên
          không có số liệu; lý do được liệt kê bên dưới.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
      <h4 className="flex items-center gap-2 font-heading text-base font-bold text-emerald-900 dark:text-emerald-200">
        <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
        Dữ liệu dinh dưỡng chính thức
      </h4>
      <div className="grid gap-4 sm:grid-cols-2">
        <NutrientTable values={nutrition.per_100g} caption="Trên 100 g món ăn" />
        {nutrition.per_serving ? (
          <NutrientTable
            values={nutrition.per_serving}
            caption={`Một khẩu phần chuẩn (${formatGrams(nutrition.serving_grams)})`}
          />
        ) : (
          <p className="rounded-xl border border-dashed border-emerald-200 p-3 text-xs text-slate-600 dark:border-emerald-900/50 dark:text-slate-400">
            Chưa có khẩu phần chuẩn đã cân cho món này.
          </p>
        )}
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Tổng khối lượng công thức đã cân: {formatGrams(nutrition.recipe_grams)}
      </p>
      <ContributionsTable contributions={nutrition.contributions} />
      {nutrition.assumptions.length > 0 && (
        <div className="text-slate-700 dark:text-slate-300">
          <h5 className="text-sm font-semibold">Giả định khi tính</h5>
          <TranslatedMessageList messages={nutrition.assumptions} className="mt-1" />
        </div>
      )}
    </section>
  );
}

function ContributionsTable({
  contributions,
}: {
  contributions: NutritionIngredientContribution[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-xs">
        <caption className="mb-2 text-left text-xs font-semibold text-slate-600 dark:text-slate-400">
          Đóng góp của từng nguyên liệu (số do dịch vụ dinh dưỡng tính)
        </caption>
        <thead>
          <tr className="text-left text-slate-500 dark:text-slate-400">
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Nguyên liệu
            </th>
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Khối lượng
            </th>
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Năng lượng
            </th>
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Đạm
            </th>
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Tinh bột
            </th>
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Béo
            </th>
            <th scope="col" className="py-1.5 font-medium">
              Nguồn
            </th>
          </tr>
        </thead>
        <tbody>
          {toContributionRows(contributions).map(({ key, line, occurrence, occurrences }) => (
            <tr
              key={key}
              className="border-t border-emerald-100 align-top dark:border-emerald-900/40"
            >
              <th scope="row" className="py-1.5 pr-3 text-left font-mono font-medium">
                {line.ingredient_id}
                {occurrences > 1 && (
                  <span className="block font-sans text-[11px] font-normal text-slate-500">
                    dòng {occurrence}/{occurrences} trong công thức
                  </span>
                )}
              </th>
              <td className="py-1.5 pr-3 tabular-nums">{formatGrams(line.grams)}</td>
              <td className="py-1.5 pr-3 tabular-nums">
                {formatNutrientValue(line.nutrients.energy_kcal, 'kcal')}
              </td>
              <td className="py-1.5 pr-3 tabular-nums">
                {formatNutrientValue(line.nutrients.protein_g, 'g')}
              </td>
              <td className="py-1.5 pr-3 tabular-nums">
                {formatNutrientValue(line.nutrients.carbs_g, 'g')}
              </td>
              <td className="py-1.5 pr-3 tabular-nums">
                {formatNutrientValue(line.nutrients.fat_g, 'g')}
              </td>
              <td className="py-1.5">
                <span lang="en">{line.source.description}</span>
                <span className="block text-slate-500">
                  FDC {line.source.food_id} · {MATCH_QUALITY_LABELS[line.match_quality]}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
