'use client';

import { useNutritionPortion } from '@/hooks/queries/useNutrition';
import { useSecondsUntil } from '@/hooks/useSecondsUntil';

import { classifyNutritionError, rateLimitDeadline } from '@/lib/api/nutritionErrors';
import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';

import { NutritionErrorState } from './NutritionStatus';
import { PortionForm } from './PortionForm';
import { PortionResultView } from './PortionResultView';

interface PortionCalculatorProps {
  dishKey: string;
}

/**
 * Khẩu phần (POST, 30 lần/phút theo Q162): không tự thử lại; sau 429 khoá nút gửi
 * cho tới hết thời gian chờ.
 */
export function PortionCalculator({ dishKey }: PortionCalculatorProps) {
  const mutation = useNutritionPortion();
  const error = mutation.error ? classifyNutritionError(mutation.error, 'portion') : null;
  const waitSeconds = useSecondsUntil(error ? rateLimitDeadline(error) : null);
  const disabledReason =
    waitSeconds > 0
      ? `Bạn vừa gửi quá nhiều yêu cầu. Có thể gửi lại sau ${waitSeconds} giây.`
      : null;

  const lastVariables = mutation.variables;
  const retry = lastVariables ? () => mutation.mutate(lastVariables) : undefined;

  return (
    <section aria-labelledby="nutrition-portion-title" className="space-y-4">
      <div>
        <h4
          id="nutrition-portion-title"
          className="font-heading text-base font-bold text-slate-900 dark:text-white"
        >
          Khẩu phần
        </h4>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Số theo khẩu phần chỉ có khi món có dữ liệu chính thức. Hệ thống cho phép tối đa{' '}
          {NUTRITION_CONFIG.RATE_LIMIT_PORTION_PER_MINUTE} lần tính mỗi phút.
        </p>
      </div>
      <PortionForm
        onSubmit={(request) => mutation.mutate({ dishKey, request })}
        isSubmitting={mutation.isPending}
        disabledReason={disabledReason}
      />
      {mutation.isError && error && <NutritionErrorState error={error} onRetry={retry} compact />}
      {mutation.isSuccess && <PortionResultView result={mutation.data} />}
    </section>
  );
}
