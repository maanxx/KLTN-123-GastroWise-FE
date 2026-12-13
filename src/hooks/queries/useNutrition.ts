import { useMutation, useQuery } from '@tanstack/react-query';

import { nutritionApi } from '@/lib/api/nutrition.api';
import {
  nutritionDishListQuery,
  nutritionDishQuery,
  nutritionIngredientQuery,
  nutritionPortionMutation,
} from '@/lib/api/nutritionQueries';

/**
 * Hooks Tra cứu dinh dưỡng (Core `/api/v1/nutrition/*`).
 * Toàn bộ cấu hình (key, cache, retry) nằm ở `nutritionQueries.ts`.
 */

export function useNutritionDishes() {
  return useQuery(nutritionDishListQuery(nutritionApi));
}

export function useNutritionDish(
  dishKey: string | null,
  includeReferenceValues: boolean,
  enabled = true,
) {
  return useQuery(nutritionDishQuery(nutritionApi, dishKey, includeReferenceValues, enabled));
}

export function useNutritionIngredient(ingredientId: string | null) {
  return useQuery(nutritionIngredientQuery(nutritionApi, ingredientId));
}

export function useNutritionPortion() {
  return useMutation(nutritionPortionMutation(nutritionApi));
}
