import { AlertTriangle } from 'lucide-react';

import { cn } from '@/lib/utils/cn';
import { translateNutritionText } from '@/lib/utils/nutritionDisplay';

interface OriginalTextDetailsProps {
  messages: string[];
  className?: string;
}

/** Mục mở rộng xem nguyên văn tiếng Anh từ dịch vụ AI (Q174). */
export function OriginalTextDetails({ messages, className }: OriginalTextDetailsProps) {
  return (
    <details className={cn('text-xs', className)}>
      <summary className="cursor-pointer font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
        Xem nội dung gốc (tiếng Anh)
      </summary>
      <ul
        lang="en"
        className="mt-2 space-y-1 break-words font-mono text-[11px] text-slate-600 dark:text-slate-400"
      >
        {messages.map((message, index) => (
          <li key={`${index}-${message}`}>{message}</li>
        ))}
      </ul>
    </details>
  );
}

interface TranslatedMessageListProps {
  messages: string[];
  className?: string;
}

/** Danh sách câu đã dịch sang tiếng Việt; câu chưa có bản dịch giữ nguyên văn. */
export function TranslatedMessageList({ messages, className }: TranslatedMessageListProps) {
  return (
    <div className={className}>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {messages.map((message, index) => {
          const translated = translateNutritionText(message);
          return (
            <li key={`${index}-${message}`}>
              {translated.text}
              {!translated.translated && (
                <span className="ml-1 text-xs opacity-75">(nguyên văn, chưa có bản dịch)</span>
              )}
            </li>
          );
        })}
      </ul>
      <OriginalTextDetails messages={messages} className="mt-3" />
    </div>
  );
}

interface BlockersPanelProps {
  blockers: string[];
  title?: string;
  description?: string;
}

/**
 * Lý do chưa có dữ liệu chính thức. Luôn hiển thị đủ, không ẩn (Q164); không có blocker → không render.
 */
export function BlockersPanel({
  blockers,
  title = 'Lý do chưa có dữ liệu chính thức',
  description,
}: BlockersPanelProps) {
  if (blockers.length === 0) return null;
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
      <h4 className="flex items-center gap-2 text-sm font-bold">
        <AlertTriangle
          className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
          aria-hidden="true"
        />
        {title}
      </h4>
      {description && <p className="mt-1 text-xs opacity-90">{description}</p>}
      <TranslatedMessageList messages={blockers} className="mt-2" />
    </section>
  );
}
