'use client';

import { useState } from 'react';

import { useNutritionDish, useNutritionIngredient } from '@/hooks/queries/useNutrition';
import { useDelayedFlag } from '@/hooks/useDelayedFlag';

import { classifyNutritionError } from '@/lib/api/nutritionErrors';
import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';
import { getMentionedIngredients } from '@/lib/utils/nutritionDisplay';
import type { NutritionDishSummary } from '@/lib/validation/schemas/nutrition.schema';

import { IngredientDetailView, IngredientMentions } from './Ingredients';
import { NutritionDishDetail } from './NutritionDishDetail';
import { NutritionErrorState, NutritionLoadingState } from './NutritionStatus';
import { PortionCalculator } from './PortionCalculator';
import { ReferenceValuesSection, type ReferenceViewState } from './ReferenceValues';

interface NutritionDishPanelProps {
  dishKey: string;
  summary?: NutritionDishSummary;
  onBack: () => void;
}

/**
 * Container của một món: tải chi tiết (không kèm tham chiếu), chỉ tải FNDDS khi người dùng
 * bấm xem, chỉ tải nguyên liệu khi người dùng mở nguyên liệu đó (tiết kiệm rate limit, Q162).
 */
export function NutritionDishPanel({ dishKey, summary, onBack }: NutritionDishPanelProps) {
  const dishQuery = useNutritionDish(dishKey, false);
  const [showReference, setShowReference] = useState(false);
  const referenceQuery = useNutritionDish(dishKey, true, showReference);
  const [openIngredientId, setOpenIngredientId] = useState<string | null>(null);

  const slowHintMs = NUTRITION_CONFIG.SLOW_LOADING_HINT_MS;
  const dishSlow = useDelayedFlag(dishQuery.isPending, slowHintMs);
  const referenceSlow = useDelayedFlag(showReference && referenceQuery.isPending, slowHintMs);

  if (dishQuery.isPending) {
    return <NutritionLoadingState label="Đang tải dữ liệu dinh dưỡng của món..." slow={dishSlow} />;
  }

  if (dishQuery.isError) {
    return (
      <NutritionErrorState
        error={classifyNutritionError(dishQuery.error, 'dish')}
        onRetry={() => void dishQuery.refetch()}
        onBack={onBack}
      />
    );
  }

  const dish = dishQuery.data;

  let referenceState: ReferenceViewState = { status: 'hidden' };
  if (showReference) {
    if (referenceQuery.isPending) {
      referenceState = { status: 'loading', slow: referenceSlow };
    } else if (referenceQuery.isError) {
      referenceState = {
        status: 'error',
        error: classifyNutritionError(referenceQuery.error, 'dish'),
      };
    } else {
      referenceState = { status: 'ready', dish: referenceQuery.data };
    }
  }

  return (
    <NutritionDishDetail
      dish={dish}
      summary={summary}
      onBack={onBack}
      referenceSlot={
        <ReferenceValuesSection
          hasReferences={dish.nutrition.references.length > 0}
          state={referenceState}
          onShow={() => setShowReference(true)}
          onHide={() => setShowReference(false)}
          onRetry={() => void referenceQuery.refetch()}
        />
      }
      portionSlot={<PortionCalculator dishKey={dishKey} />}
      ingredientsSlot={
        <IngredientMentions
          ingredients={getMentionedIngredients(dish.nutrition, dish.official)}
          matchNotes={dish.nutrition.match_notes}
          selectedId={openIngredientId}
          onToggle={(ingredientId) =>
            setOpenIngredientId((current) => (current === ingredientId ? null : ingredientId))
          }
          detail={openIngredientId ? <IngredientLookup ingredientId={openIngredientId} /> : null}
        />
      }
    />
  );
}

/** Tải một nguyên liệu khi người dùng mở nó. */
function IngredientLookup({ ingredientId }: { ingredientId: string }) {
  const query = useNutritionIngredient(ingredientId);
  const slow = useDelayedFlag(query.isPending, NUTRITION_CONFIG.SLOW_LOADING_HINT_MS);

  if (query.isPending) {
    return <NutritionLoadingState label="Đang tải nguyên liệu..." slow={slow} compact />;
  }
  if (query.isError) {
    return (
      <NutritionErrorState
        error={classifyNutritionError(query.error, 'ingredient')}
        onRetry={() => void query.refetch()}
        compact
      />
    );
  }
  return <IngredientDetailView response={query.data} />;
}
