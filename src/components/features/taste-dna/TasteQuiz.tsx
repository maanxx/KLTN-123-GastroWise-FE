'use client';

import { useState } from 'react';

import { Sparkles } from 'lucide-react';

import { Button, Card } from '@/components/ui';

import {
  TASTE_BUDGET_OPTIONS,
  TASTE_CUISINE_OPTIONS,
  TASTE_DIETARY_OPTIONS,
  TASTE_QUIZ_SAVORY_OPTIONS,
  TASTE_QUIZ_SPICY_OPTIONS,
  TASTE_QUIZ_SWEET_OPTIONS,
} from '@/lib/constants/taste-dna';
import { cn } from '@/lib/utils';
import {
  buildTasteQuizPayload,
  initialQuizAnswers,
  type TasteQuizAnswers,
} from '@/lib/utils/tasteDnaForm';
import type {
  TasteDnaProfile,
  TasteQuizPayload,
} from '@/lib/validation/schemas/tasteDna.schema';

import { TasteListEditor } from './TasteListEditor';

interface TasteQuizProps {
  profile: TasteDnaProfile;
  isSubmitting: boolean;
  /** Form chỉnh tay đang có thay đổi chưa lưu (quiz sẽ thay hồ sơ, các thay đổi đó bị bỏ). */
  hasUnsavedEdits: boolean;
  onSubmit: (payload: TasteQuizPayload) => void;
  onCancel: () => void;
}

function ChoiceGroup<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-2">
      <p id={`${name}-label`} className="text-sm font-bold text-slate-900 dark:text-white">
        {label}
      </p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${name}-label`}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                'rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors',
                selected
                  ? 'border-secondary-500 bg-secondary-500 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Quiz khẩu vị (`POST /taste-dna/quiz`). Theo BE: 3 câu bắt buộc quy đổi thành mức Cay, Ngọt,
 * Đậm đà (ghi đè giá trị cũ); Chua, Mặn, Đắng giữ nguyên; độ tin cậy được đặt lại theo quy tắc BE.
 * Ẩm thực, chế độ ăn, ngân sách được điền sẵn từ hồ sơ hiện tại để không xoá nhầm.
 */
export function TasteQuiz({
  profile,
  isSubmitting,
  hasUnsavedEdits,
  onSubmit,
  onCancel,
}: TasteQuizProps) {
  const [answers, setAnswers] = useState<TasteQuizAnswers>(() => initialQuizAnswers(profile));
  const payload = buildTasteQuizPayload(answers);
  const update = (patch: Partial<TasteQuizAnswers>) => setAnswers((prev) => ({ ...prev, ...patch }));

  return (
    <Card className="space-y-6 border-secondary-200 p-6 sm:p-8" id="taste-quiz">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-100 text-secondary-600">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Quiz khẩu vị nhanh
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Trả lời 3 câu để hệ thống đặt lại mức Cay, Ngọt và Đậm đà. Các mức Chua, Mặn, Đắng giữ nguyên.
          </p>
        </div>
      </div>

      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (payload && !isSubmitting) onSubmit(payload);
        }}
      >
        <fieldset className="space-y-5" disabled={isSubmitting}>
          <ChoiceGroup
            name="quiz-spicy"
            label="1. Bạn ăn cay ở mức nào?"
            options={TASTE_QUIZ_SPICY_OPTIONS}
            value={answers.spicyLevel}
            onChange={(spicyLevel) => update({ spicyLevel })}
          />
          <ChoiceGroup
            name="quiz-sweet"
            label="2. Bạn thích đồ ngọt tới đâu?"
            options={TASTE_QUIZ_SWEET_OPTIONS}
            value={answers.sweetTooth}
            onChange={(sweetTooth) => update({ sweetTooth })}
          />
          <ChoiceGroup
            name="quiz-savory"
            label="3. Bạn chuộng vị thanh đạm hay đậm đà?"
            options={TASTE_QUIZ_SAVORY_OPTIONS}
            value={answers.savoryPreference}
            onChange={(savoryPreference) => update({ savoryPreference })}
          />
        </fieldset>

        <TasteListEditor
          label="Ẩm thực yêu thích"
          description="Để trống thì hệ thống giữ danh sách hiện tại."
          options={TASTE_CUISINE_OPTIONS}
          value={answers.cuisines}
          onChange={(cuisines) => update({ cuisines })}
          disabled={isSubmitting}
        />
        <TasteListEditor
          label="Chế độ ăn và kiêng kỵ"
          options={TASTE_DIETARY_OPTIONS}
          value={answers.dietary}
          onChange={(dietary) => update({ dietary })}
          tone="danger"
          disabled={isSubmitting}
        />
        <ChoiceGroup
          name="quiz-budget"
          label="Mức chi tiêu"
          options={TASTE_BUDGET_OPTIONS}
          value={answers.budget}
          onChange={(budget) => update({ budget })}
        />

        {hasUnsavedEdits && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300" role="note">
            Bạn đang có thay đổi chưa lưu ở phần chỉnh tay. Gửi quiz sẽ thay hồ sơ bằng kết quả quiz và bỏ các thay đổi đó.
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={isSubmitting}>
            Đóng quiz
          </Button>
          <Button type="submit" size="sm" disabled={!payload} isLoading={isSubmitting}>
            {isSubmitting ? 'Đang gửi...' : payload ? 'Gửi quiz' : 'Trả lời đủ 3 câu để gửi'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
