'use client';

import { useEffect, useMemo, useState } from 'react';

import { RotateCcw, Save } from 'lucide-react';

import { Button, Card } from '@/components/ui';

import {
  TASTE_BUDGET_OPTIONS,
  TASTE_CUISINE_OPTIONS,
  TASTE_DIETARY_OPTIONS,
  TASTE_DIMENSIONS,
  TASTE_SLIDER_STEP,
  type TasteDimensionKey,
} from '@/lib/constants/taste-dna';
import { cn } from '@/lib/utils';
import {
  buildTasteDnaUpdatePayload,
  profileToForm,
  roundScore,
  toPercent,
  type TasteDnaFormState,
} from '@/lib/utils/tasteDnaForm';
import type {
  TasteDnaProfile,
  TasteDnaUpdatePayload,
} from '@/lib/validation/schemas/tasteDna.schema';

import { TasteListEditor } from './TasteListEditor';

interface TasteDnaEditorProps {
  /** Hồ sơ hiện tại trên BE. Component được remount (key) mỗi khi BE trả hồ sơ mới. */
  profile: TasteDnaProfile;
  isSaving: boolean;
  onSave: (payload: TasteDnaUpdatePayload) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function TasteDnaEditor({ profile, isSaving, onSave, onDirtyChange }: TasteDnaEditorProps) {
  const initial = useMemo(() => profileToForm(profile), [profile]);
  const [form, setForm] = useState<TasteDnaFormState>(initial);

  const payload = useMemo(() => buildTasteDnaUpdatePayload(profile, form), [profile, form]);
  const dirty = Object.keys(payload).length > 0;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const setScore = (key: TasteDimensionKey, value: number) =>
    setForm((prev) => ({ ...prev, scores: { ...prev.scores, [key]: roundScore(value) } }));

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && !isSaving) onSave(payload);
      }}
    >
      <Card className="space-y-5 p-6 sm:p-8">
        <div>
          <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Mức độ khẩu vị
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Kéo để chỉnh từ 0% (không thích) tới 100% (rất thích). Hệ thống dùng 6 mức này để xếp hạng gợi ý quán.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {TASTE_DIMENSIONS.map(({ key, label }) => {
            const id = `taste-${key}`;
            const value = form.scores[key];
            return (
              <div key={key} className="space-y-2">
                <div className="flex items-center justify-between text-sm font-semibold">
                  <label htmlFor={id} className="text-slate-700 dark:text-slate-200">
                    {label}
                  </label>
                  <span className="font-mono text-primary-600" data-testid={`taste-value-${key}`}>
                    {toPercent(value)}%
                  </span>
                </div>
                <input
                  id={id}
                  name={key}
                  type="range"
                  min={0}
                  max={1}
                  step={TASTE_SLIDER_STEP}
                  value={value}
                  disabled={isSaving}
                  onChange={(e) => setScore(key, Number(e.target.value))}
                  aria-valuetext={`${toPercent(value)}%`}
                  className="w-full accent-primary-500"
                />
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-6 p-6 sm:p-8">
        <TasteListEditor
          label="Ẩm thực và món yêu thích"
          description="Chọn gợi ý hoặc tự thêm món, ẩm thực bạn thích (ví dụ: Phở, Cơm tấm)."
          options={TASTE_CUISINE_OPTIONS}
          value={form.favoriteCuisines}
          onChange={(next) => setForm((prev) => ({ ...prev, favoriteCuisines: next }))}
          allowCustom
          customPlaceholder="Thêm món hoặc ẩm thực yêu thích"
          disabled={isSaving}
        />

        <TasteListEditor
          label="Chế độ ăn và kiêng kỵ"
          description="Gợi ý quán hiện lọc theo lựa chọn ăn chay và không cay; các lựa chọn khác được lưu vào hồ sơ."
          options={TASTE_DIETARY_OPTIONS}
          value={form.dietaryRestrictions}
          onChange={(next) => setForm((prev) => ({ ...prev, dietaryRestrictions: next }))}
          tone="danger"
          disabled={isSaving}
        />

        <div className="space-y-2">
          <TasteListEditor
            label="Món, nguyên liệu không thích hoặc dị ứng"
            description="Ví dụ: hành, ngò, đậu phộng, tôm."
            options={[]}
            value={form.dislikedIngredients}
            onChange={(next) => setForm((prev) => ({ ...prev, dislikedIngredients: next }))}
            allowCustom
            customPlaceholder="Thêm món hoặc nguyên liệu cần tránh"
            tone="danger"
            disabled={isSaving}
          />
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            Danh sách này được lưu vào hồ sơ nhưng hiện chưa dùng để tự lọc món. Nếu bạn bị dị ứng, hãy luôn hỏi quán trước khi gọi món.
          </p>
        </div>

        <fieldset className="space-y-3" disabled={isSaving}>
          <legend className="text-sm font-bold text-slate-900 dark:text-white">Mức chi tiêu</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Mức chi tiêu">
            {TASTE_BUDGET_OPTIONS.map((option) => {
              const selected = form.budgetPreference === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setForm((prev) => ({ ...prev, budgetPreference: option.value }))}
                  className={cn(
                    'rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors',
                    selected
                      ? 'border-primary-500 bg-primary-500 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </Card>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400" data-testid="taste-dirty-state">
          {dirty ? 'Bạn có thay đổi chưa lưu.' : 'Chưa có thay đổi.'}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!dirty || isSaving}
            onClick={() => setForm(initial)}
          >
            <RotateCcw className="mr-1.5 h-4 w-4" aria-hidden />
            Hoàn tác
          </Button>
          <Button type="submit" size="sm" disabled={!dirty} isLoading={isSaving}>
            {!isSaving && <Save className="mr-1.5 h-4 w-4" aria-hidden />}
            {isSaving ? 'Đang lưu...' : 'Lưu khẩu vị'}
          </Button>
        </div>
      </div>
    </form>
  );
}
