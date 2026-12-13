'use client';

import { BookOpen, ExternalLink } from 'lucide-react';

import { Button } from '@/components/ui/Button';

import type { NutritionErrorInfo } from '@/lib/api/nutritionErrors';
import { formatGrams, MATCH_QUALITY_LABELS, safeExternalUrl } from '@/lib/utils/nutritionDisplay';
import type {
  NutritionDishReference,
  NutritionDishResponse,
} from '@/lib/validation/schemas/nutrition.schema';

import { NutrientTable } from './NutrientTable';
import { NutritionErrorState, NutritionLoadingState } from './NutritionStatus';

/**
 * Giá trị tham chiếu FNDDS (Q169b): chỉ tải khi người dùng bấm nút, hiển thị tách riêng,
 * luôn kèm `reference_notice`. Không gộp vào dữ liệu chính thức, không quy đổi theo khẩu phần.
 */

export type ReferenceViewState =
  | { status: 'hidden' }
  | { status: 'loading'; slow: boolean }
  | { status: 'error'; error: NutritionErrorInfo }
  | { status: 'ready'; dish: NutritionDishResponse };

interface ReferenceValuesSectionProps {
  /** Món có bản ghi tham chiếu (`nutrition.references` không rỗng). */
  hasReferences: boolean;
  state: ReferenceViewState;
  onShow: () => void;
  onHide: () => void;
  onRetry: () => void;
}

export function ReferenceValuesSection({
  hasReferences,
  state,
  onShow,
  onHide,
  onRetry,
}: ReferenceValuesSectionProps) {
  if (!hasReferences) return null;

  if (state.status === 'hidden') {
    return (
      <section className="rounded-2xl border border-dashed border-sky-300 bg-sky-50/50 p-4 dark:border-sky-900/60 dark:bg-sky-950/20">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          Món này có bản ghi tham chiếu FNDDS (USDA) gần giống. Đây không phải dữ liệu dinh dưỡng
          chính thức của món.
        </p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onShow}
          className="mt-3 border border-sky-300 text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:text-sky-200 dark:hover:bg-sky-950"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Xem giá trị tham chiếu FNDDS
        </Button>
      </section>
    );
  }

  if (state.status === 'loading') {
    return (
      <NutritionLoadingState
        label="Đang tải giá trị tham chiếu FNDDS..."
        slow={state.slow}
        compact
      />
    );
  }

  if (state.status === 'error') {
    return (
      <NutritionErrorState
        error={state.error}
        onRetry={onRetry}
        onBack={onHide}
        backLabel="Ẩn tham chiếu"
        compact
      />
    );
  }

  return <ReferenceValuesPanel dish={state.dish} onHide={onHide} />;
}

interface ReferenceValuesPanelProps {
  dish: NutritionDishResponse;
  onHide: () => void;
}

export function ReferenceValuesPanel({ dish, onHide }: ReferenceValuesPanelProps) {
  const hideButton = (
    <Button type="button" size="sm" variant="ghost" onClick={onHide}>
      Ẩn tham chiếu
    </Button>
  );

  // Không có số tham chiếu (hoặc thiếu thông báo) thì không hiển thị số nào.
  if (!dish.reference_values_included || !dish.reference_notice) {
    return (
      <section
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-sky-300 p-4 text-sm text-slate-600 dark:border-sky-900/60 dark:text-slate-400"
      >
        Món này không có giá trị tham chiếu FNDDS để hiển thị.
        {hideButton}
      </section>
    );
  }

  return (
    <section
      aria-label="Giá trị tham chiếu FNDDS, không phải dữ liệu chính thức"
      className="rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/60 p-5 dark:border-sky-900/60 dark:bg-sky-950/20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-sky-800 dark:bg-sky-900/60 dark:text-sky-200">
            THAM CHIẾU — KHÔNG PHẢI DỮ LIỆU CHÍNH THỨC
          </p>
          <h4 className="mt-2 font-heading text-base font-bold text-slate-900 dark:text-white">
            Giá trị tham chiếu FNDDS
          </h4>
        </div>
        {hideButton}
      </div>
      <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
        Đây là số liệu của một bản ghi trong cơ sở dữ liệu FNDDS (USDA, công thức món ăn của Mỹ),
        chỉ gần giống món này. Không dùng như giá trị dinh dưỡng của món và không quy đổi theo khẩu
        phần.
      </p>
      <blockquote className="mt-3 rounded-xl border border-sky-200 bg-white/80 p-3 text-xs text-slate-700 dark:border-sky-900/60 dark:bg-slate-900 dark:text-slate-300">
        <p className="font-semibold text-sky-900 dark:text-sky-200">
          Thông báo từ dịch vụ dinh dưỡng (nguyên văn):
        </p>
        <p lang="en" className="mt-1">
          {dish.reference_notice}
        </p>
      </blockquote>
      {dish.nutrition.references.map((reference) => (
        <ReferenceRecord
          key={`${reference.source.source_id}-${reference.source.food_id}`}
          reference={reference}
        />
      ))}
    </section>
  );
}

function ReferenceRecord({ reference }: { reference: NutritionDishReference }) {
  const source = reference.source;
  const sourceUrl = safeExternalUrl(source.url);
  const portions = Object.entries(reference.portions);

  return (
    <article className="mt-4 rounded-xl border border-sky-200 bg-white/90 p-4 dark:border-sky-900/60 dark:bg-slate-900">
      <h5 lang="en" className="text-sm font-bold text-slate-900 dark:text-white">
        {source.description}
      </h5>
      <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-2">
        <div>
          <dt className="inline font-semibold">Nguồn: </dt>
          <dd className="inline" lang="en">
            {source.name ?? source.source_id}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Mã FDC: </dt>
          <dd className="inline">{source.food_id}</dd>
        </div>
        {source.food_code && (
          <div>
            <dt className="inline font-semibold">Mã FNDDS: </dt>
            <dd className="inline">{source.food_code}</dd>
          </div>
        )}
        <div>
          <dt className="inline font-semibold">Giấy phép: </dt>
          <dd className="inline">{source.license}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="inline font-semibold">Mức khớp với món: </dt>
          <dd className="inline">{MATCH_QUALITY_LABELS[reference.match_quality]}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">{reference.match_note}</p>
      <div className="mt-3">
        {reference.per_100g ? (
          <NutrientTable
            values={reference.per_100g}
            caption="Trên 100 g của bản ghi tham chiếu (không phải của món)"
            tone="reference"
          />
        ) : (
          <p className="text-xs italic text-slate-500">Bản ghi này không có số liệu tham chiếu.</p>
        )}
      </div>
      {portions.length > 0 && (
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          Khối lượng khẩu phần ghi trong bản ghi (chỉ là khối lượng, không phải dinh dưỡng):{' '}
          {portions.map(([name, grams]) => `${name} = ${formatGrams(grams)}`).join('; ')}
        </p>
      )}
      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
        >
          Xem nguồn dữ liệu
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}
    </article>
  );
}
