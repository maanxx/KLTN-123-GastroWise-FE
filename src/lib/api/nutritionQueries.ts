import { queryOptions } from '@tanstack/react-query';

import type { NutritionApi } from '@/lib/api/nutrition.api';
import { NutritionApiError, type NutritionErrorKind } from '@/lib/api/nutritionErrors';
import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';
import type { NutritionPortionRequest } from '@/lib/validation/schemas/nutrition.schema';

/**
 * Cấu hình React Query cho Nutrition, tách khỏi hook để kiểm thử với QueryClient thật.
 *
 * Rate limit Core (Q162): GET 60/phút, POST khẩu phần 30/phút theo IP + route. Vì vậy:
 * - cache 5 phút, không refetch khi focus lại tab;
 * - chỉ tự thử lại 1 lần cho lỗi mạng/timeout/5xx, KHÔNG tự thử lại 4xx/429/dữ liệu sai
 *   (đè mặc định `retry: 2` của QueryProvider);
 * - mutation khẩu phần không tự thử lại (đè mặc định `retry: 1`).
 */

export const nutritionQueryKeys = {
  all: ['nutrition'] as const,
  dishList: () => ['nutrition', 'dishes'] as const,
  dish: (dishKey: string, includeReferenceValues: boolean) =>
    ['nutrition', 'dish', dishKey, includeReferenceValues ? 'with-reference' : 'official'] as const,
  ingredient: (ingredientId: string) => ['nutrition', 'ingredient', ingredientId] as const,
};

const AUTO_RETRY_KINDS: readonly NutritionErrorKind[] = [
  'network',
  'timeout',
  'service_unavailable',
  'server_error',
];

/** Chính sách `retry` của React Query (`failureCount` bắt đầu từ 0 ở lần lỗi đầu). */
export function shouldRetryNutritionRequest(failureCount: number, error: unknown): boolean {
  if (failureCount >= NUTRITION_CONFIG.MAX_AUTO_RETRIES) return false;
  return error instanceof NutritionApiError && AUTO_RETRY_KINDS.includes(error.info.kind);
}

const sharedQueryOptions = {
  staleTime: NUTRITION_CONFIG.STALE_TIME_MS,
  retry: shouldRetryNutritionRequest,
  retryDelay: NUTRITION_CONFIG.RETRY_DELAY_MS,
  refetchOnWindowFocus: false,
} as const;

export function nutritionDishListQuery(api: NutritionApi) {
  return queryOptions({
    queryKey: nutritionQueryKeys.dishList(),
    queryFn: ({ signal }) => api.listDishes({ signal }),
    ...sharedQueryOptions,
  });
}

/** `dishKey = null` → query tắt (chưa chọn món). */
export function nutritionDishQuery(
  api: NutritionApi,
  dishKey: string | null,
  includeReferenceValues: boolean,
  enabled = true,
) {
  return queryOptions({
    queryKey: nutritionQueryKeys.dish(dishKey ?? '', includeReferenceValues),
    queryFn: ({ signal }) => api.getDish(dishKey ?? '', includeReferenceValues, { signal }),
    enabled: enabled && dishKey !== null,
    ...sharedQueryOptions,
  });
}

/** Nguyên liệu chỉ tải khi người dùng bấm xem (`ingredientId = null` → tắt). */
export function nutritionIngredientQuery(api: NutritionApi, ingredientId: string | null) {
  return queryOptions({
    queryKey: nutritionQueryKeys.ingredient(ingredientId ?? ''),
    queryFn: ({ signal }) => api.getIngredient(ingredientId ?? '', { signal }),
    enabled: ingredientId !== null,
    ...sharedQueryOptions,
  });
}

export interface NutritionPortionVariables {
  dishKey: string;
  request: NutritionPortionRequest;
}

export function nutritionPortionMutation(api: NutritionApi) {
  return {
    mutationKey: ['nutrition', 'portion'] as const,
    mutationFn: ({ dishKey, request }: NutritionPortionVariables) =>
      api.calculatePortion(dishKey, request),
    retry: 0,
  };
}
