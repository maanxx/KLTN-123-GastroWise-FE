import type { ReactNode } from 'react';

import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

import { DATA_QUALITY_DISPLAY, RECIPE_STATUS_LABELS } from '@/lib/utils/nutritionDisplay';
import type {
  NutritionDishResponse,
  NutritionDishSummary,
} from '@/lib/validation/schemas/nutrition.schema';

import { DataQualityBadge } from './DataQualityBadge';
import { OfficialNutritionPanel } from './OfficialNutritionPanel';
import { BlockersPanel } from './TranslatedMessages';

interface NutritionDishDetailProps {
  dish: NutritionDishResponse;
  /** Tên món lấy từ danh sách (response chi tiết không có tên). */
  summary?: NutritionDishSummary;
  onBack: () => void;
  /** Phần tham chiếu FNDDS, khẩu phần, nguyên liệu do container truyền vào. */
  referenceSlot?: ReactNode;
  portionSlot?: ReactNode;
  ingredientsSlot?: ReactNode;
}

/** Chi tiết dinh dưỡng một món: chính thức → lý do chặn → tham chiếu → khẩu phần → nguyên liệu. */
export function NutritionDishDetail({
  dish,
  summary,
  onBack,
  referenceSlot,
  portionSlot,
  ingredientsSlot,
}: NutritionDishDetailProps) {
  const nutrition = dish.nutrition;
  const recipe = nutrition.recipe;

  return (
    <Card className="space-y-6 border-amber-200/80 p-6 shadow-lg dark:border-amber-900/40">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={onBack}
        className="-ml-2 -mt-2 px-2 md:hidden"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Về danh sách món
      </Button>

      <header className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary?.name_vi ?? nutrition.dish_key}
          </h3>
          {summary?.name_en && (
            <p lang="en" className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {summary.name_en}
            </p>
          )}
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {DATA_QUALITY_DISPLAY[nutrition.data_quality].description}
          </p>
        </div>
        <DataQualityBadge quality={nutrition.data_quality} className="self-start" />
      </header>

      <OfficialNutritionPanel dish={dish} />
      <BlockersPanel blockers={nutrition.blockers} />

      {recipe && (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Trạng thái công thức: {RECIPE_STATUS_LABELS[recipe.status]}
          {recipe.measured_on ? ` (cân ngày ${recipe.measured_on})` : ''}.
        </p>
      )}

      {referenceSlot}
      {portionSlot}
      {ingredientsSlot}
    </Card>
  );
}
