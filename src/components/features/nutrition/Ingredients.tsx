'use client';

import type { ReactNode } from 'react';

import { ChevronRight, Leaf } from 'lucide-react';

import { cn } from '@/lib/utils/cn';
import {
  FOOD_STATE_LABELS,
  MATCH_QUALITY_LABELS,
  type MentionedIngredients,
} from '@/lib/utils/nutritionDisplay';
import type { NutritionIngredientResponse } from '@/lib/validation/schemas/nutrition.schema';

import { NutrientTable } from './NutrientTable';
import { BlockersPanel } from './TranslatedMessages';

/** Tiêu đề bắt buộc khi danh sách không đầy đủ (Q170). */
export const INCOMPLETE_INGREDIENTS_TITLE = 'Nguyên liệu được nhắc tới (không đầy đủ)';

interface IngredientMentionsProps {
  ingredients: MentionedIngredients;
  matchNotes: Record<string, string>;
  selectedId: string | null;
  onToggle: (ingredientId: string) => void;
  /** Chi tiết của nguyên liệu đang mở (container truyền vào). */
  detail?: ReactNode;
}

/**
 * Nguyên liệu của món. Món bị chặn chỉ có các nguyên liệu được nhắc tới trong dữ liệu AI,
 * nên luôn ghi rõ "không đầy đủ"; không tự suy diễn hay bổ sung nguyên liệu.
 */
export function IngredientMentions({
  ingredients,
  matchNotes,
  selectedId,
  onToggle,
  detail,
}: IngredientMentionsProps) {
  const title = ingredients.complete ? 'Nguyên liệu trong công thức' : INCOMPLETE_INGREDIENTS_TITLE;

  return (
    <section aria-labelledby="nutrition-ingredients-title">
      <h4
        id="nutrition-ingredients-title"
        className="flex items-center gap-2 font-heading text-base font-bold text-slate-900 dark:text-white"
      >
        <Leaf className="h-4 w-4 text-emerald-500" aria-hidden="true" />
        {title}
      </h4>
      {!ingredients.complete && (
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Dịch vụ dinh dưỡng chưa trả danh sách nguyên liệu đầy đủ cho món chưa có dữ liệu chính
          thức. Đây chỉ là các nguyên liệu được nhắc tới trong ghi chú đối chiếu và lý do chặn;
          GastroWise không tự bổ sung nguyên liệu.
        </p>
      )}
      {ingredients.ids.length === 0 ? (
        <p className="mt-3 text-sm italic text-slate-500">
          Không có nguyên liệu nào được nhắc tới.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {ingredients.ids.map((ingredientId) => {
            const open = ingredientId === selectedId;
            return (
              <li
                key={ingredientId}
                className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => onToggle(ingredientId)}
                  aria-expanded={open}
                  className="focus-ring flex w-full items-center justify-between gap-2 text-left"
                >
                  <span className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {ingredientId}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {open ? 'Ẩn chi tiết' : 'Xem chi tiết'}
                    <ChevronRight
                      className={cn('h-4 w-4 transition-transform', open && 'rotate-90')}
                      aria-hidden="true"
                    />
                  </span>
                </button>
                {matchNotes[ingredientId] && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Ghi chú đối chiếu: {matchNotes[ingredientId]}
                  </p>
                )}
                {open && detail && <div className="mt-3">{detail}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface IngredientDetailViewProps {
  response: NutritionIngredientResponse;
}

/** Chi tiết một nguyên liệu. Số chỉ hiện khi `official = true` (AI N2b mục 2). */
export function IngredientDetailView({ response }: IngredientDetailViewProps) {
  const ingredient = response.ingredient;
  const source = ingredient.source;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
      <div>
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          {ingredient.name_vi ?? ingredient.ingredient_id}
        </p>
        {ingredient.name_en && <p lang="en">{ingredient.name_en}</p>}
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {ingredient.state && (
          <div>
            <dt className="inline font-semibold">Trạng thái: </dt>
            <dd className="inline">{FOOD_STATE_LABELS[ingredient.state]}</dd>
          </div>
        )}
        {ingredient.match_quality && (
          <div>
            <dt className="inline font-semibold">Mức khớp: </dt>
            <dd className="inline">{MATCH_QUALITY_LABELS[ingredient.match_quality]}</dd>
          </div>
        )}
        {source && (
          <>
            <div className="sm:col-span-2">
              <dt className="inline font-semibold">Nguồn: </dt>
              <dd className="inline" lang="en">
                {source.description} ({source.name ?? source.source_id})
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold">Mã FDC: </dt>
              <dd className="inline">{source.food_id}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">Giấy phép: </dt>
              <dd className="inline">{source.license}</dd>
            </div>
          </>
        )}
      </dl>
      {ingredient.match_note && <p>Ghi chú đối chiếu: {ingredient.match_note}</p>}
      {response.official ? (
        <NutrientTable
          values={ingredient.per_100g}
          caption="Dữ liệu chính thức của nguyên liệu, trên 100 g"
        />
      ) : (
        <p role="status" className="font-medium text-slate-600 dark:text-slate-400">
          Chưa có số liệu chính thức cho nguyên liệu này.
        </p>
      )}
      <BlockersPanel blockers={ingredient.blockers} title="Lý do nguyên liệu chưa đủ điều kiện" />
    </div>
  );
}
