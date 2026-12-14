'use client';

import { useId, useState, type KeyboardEvent } from 'react';

import { Check, Plus, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  addTasteItem,
  listIncludes,
  removeTasteItem,
  toggleTasteItem,
} from '@/lib/utils/tasteDnaForm';

interface TasteListEditorProps {
  label: string;
  description?: string;
  /** Lựa chọn có sẵn (chip). */
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  /** Cho phép nhập thêm mục ngoài danh sách có sẵn. */
  allowCustom?: boolean;
  customPlaceholder?: string;
  tone?: 'primary' | 'danger';
  disabled?: boolean;
}

/**
 * Chọn nhiều mục: chip có sẵn + (tuỳ chọn) ô nhập mục riêng.
 * Mục đã lưu trên BE mà không nằm trong danh sách có sẵn vẫn hiển thị và giữ nguyên,
 * để lưu lại không làm mất dữ liệu cũ (ví dụ hồ sơ demo có "Phở", "Món Việt").
 */
export function TasteListEditor({
  label,
  description,
  options,
  value,
  onChange,
  allowCustom = false,
  customPlaceholder,
  tone = 'primary',
  disabled = false,
}: TasteListEditorProps) {
  const inputId = useId();
  const [draft, setDraft] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const extraItems = value.filter((item) => !options.some((opt) => listIncludes([opt], item)));
  const selectedClass =
    tone === 'danger'
      ? 'border-rose-500 bg-rose-500 text-white shadow-sm'
      : 'border-primary-500 bg-primary-500 text-white shadow-sm';

  const submitDraft = () => {
    const result = addTasteItem(value, draft);
    if (!result.ok) {
      setInputError(result.message);
      return;
    }
    onChange(result.list);
    setDraft('');
    setInputError(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitDraft();
    }
  };

  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="text-sm font-bold text-slate-900 dark:text-white">{label}</legend>
      {description && <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>}

      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = listIncludes(value, option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(toggleTasteItem(value, option))}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                selected
                  ? selectedClass
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
              )}
            >
              {selected && <Check className="h-3.5 w-3.5" aria-hidden />}
              {option}
            </button>
          );
        })}
        {extraItems.map((item) => (
          <span
            key={item}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold',
              selectedClass,
            )}
          >
            {item}
            <button
              type="button"
              onClick={() => onChange(removeTasteItem(value, item))}
              aria-label={`Bỏ "${item}"`}
              className="rounded-full p-0.5 hover:bg-white/20"
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          </span>
        ))}
      </div>

      {allowCustom && (
        <div className="space-y-1.5">
          <label htmlFor={inputId} className="sr-only">
            {`Thêm mục cho "${label}"`}
          </label>
          <div className="flex gap-2">
            <input
              id={inputId}
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (inputError) setInputError(null);
              }}
              onKeyDown={onKeyDown}
              placeholder={customPlaceholder}
              aria-invalid={inputError ? true : undefined}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={submitDraft}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Thêm
            </button>
          </div>
          {inputError && (
            <p className="text-xs font-medium text-rose-600" role="alert">
              {inputError}
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
