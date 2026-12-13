import { cn } from '@/lib/utils/cn';
import { formatNutrientValue, NUTRIENT_ROWS } from '@/lib/utils/nutritionDisplay';
import type { NutrientValues } from '@/lib/validation/schemas/nutrition.schema';

interface NutrientTableProps {
  values: NutrientValues;
  caption: string;
  tone?: 'official' | 'reference';
}

/**
 * Bảng 4 chỉ số. Hiển thị đúng số nhận được; `null` → "Chưa có", không bao giờ thành 0.
 * Viền bo góc đặt ở khung bọc ngoài để góc bo không cắt mất chữ của caption.
 */
export function NutrientTable({ values, caption, tone = 'official' }: NutrientTableProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border',
        tone === 'official'
          ? 'border-emerald-200 bg-white dark:border-emerald-900/50 dark:bg-slate-900'
          : 'border-sky-200 bg-white/80 dark:border-sky-900/50 dark:bg-slate-900',
      )}
    >
      <table className="w-full text-sm">
        <caption className="border-b border-slate-100 px-3 py-2 text-left text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
          {caption}
        </caption>
        <tbody>
          {NUTRIENT_ROWS.map((row) => {
            const value = values[row.key];
            return (
              <tr
                key={row.key}
                className="border-t border-slate-100 first:border-t-0 dark:border-slate-800"
              >
                <th
                  scope="row"
                  className="px-3 py-2 text-left font-medium text-slate-700 dark:text-slate-300"
                >
                  {row.label}
                </th>
                <td
                  className={cn(
                    'px-3 py-2 text-right font-semibold tabular-nums',
                    value === null
                      ? 'italic text-slate-400 dark:text-slate-500'
                      : 'text-slate-900 dark:text-white',
                  )}
                >
                  {formatNutrientValue(value, row.unit)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
