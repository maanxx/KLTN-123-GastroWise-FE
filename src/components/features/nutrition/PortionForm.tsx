'use client';

import { useState, type FormEvent } from 'react';

import { Calculator } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';
import { cn } from '@/lib/utils/cn';
import { formatNutritionNumber } from '@/lib/utils/nutritionDisplay';
import {
  buildPortionRequest,
  type NutritionPortionRequest,
  type NutritionPortionSize,
  type NutritionPortionUnit,
  type PortionFormValues,
} from '@/lib/validation/schemas/nutrition.schema';

const UNIT_OPTIONS: ReadonlyArray<{ value: NutritionPortionUnit; label: string }> = [
  { value: 'grams', label: 'Theo số gram' },
  { value: 'size', label: 'Theo cỡ (S, M, L)' },
  { value: 'count', label: 'Theo số phần' },
];

const SIZE_OPTIONS: readonly NutritionPortionSize[] = ['S', 'M', 'L'];

const INITIAL_VALUES: PortionFormValues = { unit: 'grams', grams: '', size: '', count: '' };

interface PortionFormProps {
  onSubmit: (request: NutritionPortionRequest) => void;
  isSubmitting: boolean;
  /** Lý do tạm khoá nút gửi (ví dụ đang chờ sau 429); `null` = cho phép gửi. */
  disabledReason: string | null;
}

/**
 * Form khẩu phần. Kiểm phía client đúng quy tắc của Core trước khi gửi;
 * body chỉ gồm `unit` + `amount` hoặc `size` (không trường thừa).
 */
export function PortionForm({ onSubmit, isSubmitting, disabledReason }: PortionFormProps) {
  const [values, setValues] = useState<PortionFormValues>(INITIAL_VALUES);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const update = (patch: Partial<PortionFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setValidationMessage(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = buildPortionRequest(values);
    if (!result.ok) {
      setValidationMessage(result.message);
      return;
    }
    onSubmit(result.request);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <fieldset>
        <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Cách nhập khẩu phần
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {UNIT_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                values.unit === option.value
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-slate-200 text-slate-600 hover:border-amber-300 dark:border-slate-700 dark:text-slate-300',
              )}
            >
              <input
                type="radio"
                name="portion-unit"
                value={option.value}
                checked={values.unit === option.value}
                onChange={() => update({ unit: option.value })}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      {values.unit === 'grams' && (
        <Input
          id="portion-grams"
          name="portion-grams"
          label="Số gram"
          inputMode="decimal"
          placeholder="Ví dụ: 350 hoặc 350,5"
          value={values.grams}
          onChange={(event) => update({ grams: event.target.value })}
          helperText={`Lớn hơn 0 và tối đa ${formatNutritionNumber(NUTRITION_CONFIG.PORTION_MAX_GRAMS)} g. Dấu phẩy là phần thập phân (350,5), dấu chấm ngăn cách hàng nghìn (1.500 = 1500 g).`}
        />
      )}

      {values.unit === 'size' && (
        <fieldset>
          <legend className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Cỡ khẩu phần
          </legend>
          <div className="mt-2 flex gap-2">
            {SIZE_OPTIONS.map((size) => (
              <label
                key={size}
                className={cn(
                  'flex h-10 w-12 cursor-pointer items-center justify-center rounded-xl border text-sm font-bold transition-colors',
                  values.size === size
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-slate-200 text-slate-600 hover:border-amber-300 dark:border-slate-700 dark:text-slate-300',
                )}
              >
                <input
                  type="radio"
                  name="portion-size"
                  value={size}
                  checked={values.size === size}
                  onChange={() => update({ size })}
                  className="sr-only"
                />
                {size}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {values.unit === 'count' && (
        <Input
          id="portion-count"
          name="portion-count"
          label="Số phần"
          inputMode="numeric"
          placeholder="Ví dụ: 2"
          value={values.count}
          onChange={(event) => update({ count: event.target.value })}
          helperText={`Số nguyên từ ${NUTRITION_CONFIG.PORTION_MIN_COUNT} đến ${NUTRITION_CONFIG.PORTION_MAX_COUNT}.`}
        />
      )}

      {validationMessage && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {validationMessage}
        </p>
      )}
      {disabledReason && (
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{disabledReason}</p>
      )}

      <Button
        type="submit"
        size="sm"
        isLoading={isSubmitting}
        disabled={disabledReason !== null}
        className="bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600"
      >
        {!isSubmitting && <Calculator className="h-4 w-4" aria-hidden="true" />}
        Xem dinh dưỡng cho khẩu phần
      </Button>
    </form>
  );
}
