'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { Salad, UtensilsCrossed } from 'lucide-react';

import { useNutritionDishes } from '@/hooks/queries/useNutrition';
import { useDelayedFlag } from '@/hooks/useDelayedFlag';

import { classifyNutritionError } from '@/lib/api/nutritionErrors';
import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';
import { buildPathWithDishKey, readDishKeyFromSearch } from '@/lib/utils/nutritionUrl';

import { NutritionDishList } from './NutritionDishList';
import { NutritionDishPanel } from './NutritionDishPanel';
import { NutritionErrorState, NutritionLoadingState } from './NutritionStatus';
import { BlockersPanel } from './TranslatedMessages';

const DETAIL_ANCHOR_ID = 'nutrition-dish-detail';

/**
 * Section "Tra cứu dinh dưỡng món ăn" (AI Nutrition, nghiệp vụ B) trên `/ai-nutri`.
 * Độc lập với luồng nhận diện ảnh (nghiệp vụ A) phía trên: không dùng chung state hay API.
 */
export function NutritionLookupSection() {
  const dishesQuery = useNutritionDishes();
  const [selectedDishKey, setSelectedDishKey] = useState<string | null>(null);
  const listSlow = useDelayedFlag(dishesQuery.isPending, NUTRITION_CONFIG.SLOW_LOADING_HINT_MS);

  // Mở thẳng một món qua `?dish=<dish_key>` (đọc một lần khi vào trang).
  useEffect(() => {
    setSelectedDishKey(readDishKeyFromSearch(window.location.search));
  }, []);

  const selectDish = useCallback((dishKey: string | null) => {
    setSelectedDishKey(dishKey);
    // Chỉ thay URL (không điều hướng) để không ảnh hưởng state của luồng nhận diện ảnh.
    window.history.replaceState(
      window.history.state,
      '',
      buildPathWithDishKey(window.location.href, dishKey),
    );
    // Màn hình hẹp: chi tiết nằm dưới danh sách, cuộn tới để người dùng thấy ngay.
    if (dishKey && window.matchMedia('(max-width: 767px)').matches) {
      window.requestAnimationFrame(() =>
        document.getElementById(DETAIL_ANCHOR_ID)?.scrollIntoView({ behavior: 'smooth' }),
      );
    }
  }, []);

  let content: ReactNode;
  if (dishesQuery.isPending) {
    content = <NutritionLoadingState label="Đang tải danh sách món..." slow={listSlow} />;
  } else if (dishesQuery.isError) {
    content = (
      <NutritionErrorState
        error={classifyNutritionError(dishesQuery.error, 'dish_list')}
        onRetry={() => void dishesQuery.refetch()}
      />
    );
  } else {
    const { dishes, recipe_provenance_blockers: provenanceBlockers } = dishesQuery.data;
    const selectedSummary = dishes.find((dish) => dish.dish_key === selectedDishKey);
    content = (
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
        <div className="space-y-4 md:col-span-5 lg:col-span-4">
          <NutritionDishList
            dishes={dishes}
            selectedKey={selectedDishKey}
            onSelect={(dishKey) => selectDish(dishKey)}
          />
          <BlockersPanel
            blockers={provenanceBlockers}
            title="Lưu ý chung cho mọi món"
            description="Lý do áp dụng cho toàn bộ dữ liệu dinh dưỡng hiện tại."
          />
        </div>
        <div id={DETAIL_ANCHOR_ID} className="scroll-mt-28 md:col-span-7 lg:col-span-8">
          {selectedDishKey ? (
            <NutritionDishPanel
              key={selectedDishKey}
              dishKey={selectedDishKey}
              summary={selectedSummary}
              onBack={() => selectDish(null)}
            />
          ) : (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <UtensilsCrossed className="mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
              <p className="font-heading font-bold text-slate-700 dark:text-slate-300">
                Chưa chọn món
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                Chọn một món trong danh sách để xem dữ liệu dinh dưỡng, lý do chưa có dữ liệu chính
                thức, khẩu phần và nguyên liệu.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <section
      id="tra-cuu-dinh-duong"
      aria-labelledby="nutrition-lookup-title"
      className="mt-16 border-t border-amber-100 pt-12 dark:border-slate-800"
    >
      <header className="mb-8 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Salad className="h-4 w-4" aria-hidden="true" />
          AI Nutrition
        </div>
        <h2
          id="nutrition-lookup-title"
          className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl"
        >
          Tra cứu dinh dưỡng món ăn
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Chọn một món để xem dữ liệu dinh dưỡng. GastroWise chỉ hiển thị số khi có dữ liệu chính
          thức; khi chưa có, hệ thống nêu rõ lý do. Giá trị tham chiếu FNDDS (nếu có) được tách
          riêng và chỉ hiện khi bạn chọn xem.
        </p>
      </header>
      {content}
    </section>
  );
}
