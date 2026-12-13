'use client';

import {
  AlertCircle,
  Clock,
  FileWarning,
  Loader2,
  Lock,
  RefreshCw,
  SearchX,
  ServerCrash,
  ServerOff,
  ShieldAlert,
  Timer,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';

import { useSecondsUntil } from '@/hooks/useSecondsUntil';

import {
  rateLimitDeadline,
  type NutritionErrorInfo,
  type NutritionErrorKind,
} from '@/lib/api/nutritionErrors';
import { cn } from '@/lib/utils/cn';

const ERROR_ICONS: Record<NutritionErrorKind, LucideIcon> = {
  api_unavailable: ServerOff,
  not_found: SearchX,
  unauthorized: Lock,
  forbidden: ShieldAlert,
  rate_limited: Timer,
  service_unavailable: ServerOff,
  server_error: ServerCrash,
  timeout: Clock,
  network: WifiOff,
  invalid_input: AlertCircle,
  invalid_response: FileWarning,
  unknown: AlertCircle,
};

interface NutritionErrorStateProps {
  error: NutritionErrorInfo;
  onRetry?: () => void;
  onBack?: () => void;
  backLabel?: string;
  compact?: boolean;
}

/**
 * Trạng thái lỗi: tiêu đề, giải thích ngắn, hướng dẫn tiếp theo, nút thử lại khi phù hợp.
 * Chỉ dùng câu định sẵn trong `NutritionErrorInfo` (không message thô, URL hay stack trace).
 * Với 429: nút thử lại bị khoá và đếm ngược tới hết thời gian chờ.
 */
export function NutritionErrorState({
  error,
  onRetry,
  onBack,
  backLabel = 'Về danh sách món',
  compact = false,
}: NutritionErrorStateProps) {
  const waitSeconds = useSecondsUntil(rateLimitDeadline(error));
  const waiting = waitSeconds > 0;
  const Icon = ERROR_ICONS[error.kind];

  let action = error.action;
  if (error.kind === 'rate_limited') {
    action = waiting
      ? `Vui lòng thử lại sau ${waitSeconds} giây.`
      : 'Bạn có thể thử lại ngay bây giờ.';
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center rounded-2xl border border-rose-200 bg-white text-center dark:border-rose-900/40 dark:bg-slate-900',
        compact ? 'p-5' : 'min-h-[220px] justify-center p-8',
      )}
    >
      <Icon
        className={cn('mb-3 text-rose-500', compact ? 'h-8 w-8' : 'h-10 w-10')}
        aria-hidden="true"
      />
      <h4 className="font-heading font-bold text-slate-800 dark:text-slate-200">{error.title}</h4>
      <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">{error.message}</p>
      <p className="mt-2 max-w-md text-xs font-medium text-slate-700 dark:text-slate-300">
        {action}
      </p>
      {((error.retryable && onRetry) || onBack) && (
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {error.retryable && onRetry && (
            <Button
              type="button"
              size="sm"
              onClick={onRetry}
              disabled={waiting}
              className="bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {waiting ? `Thử lại sau ${waitSeconds} giây` : 'Thử lại'}
            </Button>
          )}
          {onBack && (
            <Button type="button" size="sm" variant="ghost" onClick={onBack}>
              {backLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

interface NutritionLoadingStateProps {
  label: string;
  /** Tải lâu (cold start Render): thêm gợi ý chờ. */
  slow?: boolean;
  compact?: boolean;
}

export function NutritionLoadingState({
  label,
  slow = false,
  compact = false,
}: NutritionLoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white text-center dark:border-slate-800 dark:bg-slate-900',
        compact ? 'p-5' : 'min-h-[220px] p-8',
      )}
    >
      <Loader2 className="mb-3 h-8 w-8 animate-spin text-amber-500" aria-hidden="true" />
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</p>
      {slow && (
        <p className="mt-2 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          Máy chủ có thể đang khởi động lại, việc này thường mất khoảng 30 giây. Vui lòng chờ thêm.
        </p>
      )}
    </div>
  );
}
