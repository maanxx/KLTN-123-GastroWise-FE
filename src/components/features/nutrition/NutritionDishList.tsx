import { ChevronRight } from 'lucide-react';

import { cn } from '@/lib/utils/cn';
import type { NutritionDishSummary } from '@/lib/validation/schemas/nutrition.schema';

import { DataQualityBadge } from './DataQualityBadge';

interface NutritionDishListProps {
  dishes: NutritionDishSummary[];
  selectedKey: string | null;
  onSelect: (dishKey: string) => void;
}

function statusLine(dish: NutritionDishSummary): string {
  if (dish.official) return 'Có dữ liệu dinh dưỡng chính thức';
  if (dish.blockers.length === 0) return 'Chưa có dữ liệu dinh dưỡng chính thức';
  return `Chưa có dữ liệu chính thức: ${dish.blockers.length} lý do`;
}

/** Danh sách món có trong dữ liệu dinh dưỡng, kèm nhãn mức dữ liệu. */
export function NutritionDishList({ dishes, selectedKey, onSelect }: NutritionDishListProps) {
  if (dishes.length === 0) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400"
      >
        Chưa có món ăn nào trong dữ liệu dinh dưỡng.
      </div>
    );
  }

  return (
    <ul className="space-y-3" aria-label="Danh sách món ăn có dữ liệu dinh dưỡng">
      {dishes.map((dish) => {
        const selected = dish.dish_key === selectedKey;
        return (
          <li key={dish.dish_key}>
            <button
              type="button"
              onClick={() => onSelect(dish.dish_key)}
              aria-pressed={selected}
              className={cn(
                'focus-ring group flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-all',
                selected
                  ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300 dark:border-amber-700 dark:bg-amber-950/40 dark:ring-amber-800'
                  : 'border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-800',
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-heading font-bold text-slate-900 dark:text-white">
                    {dish.name_vi}
                  </p>
                  <DataQualityBadge quality={dish.data_quality} />
                </div>
                {dish.name_en && (
                  <p lang="en" className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {dish.name_en}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {statusLine(dish)}
                </p>
              </div>
              <ChevronRight
                className={cn(
                  'h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5',
                  selected && 'text-amber-500',
                )}
                aria-hidden="true"
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
