'use client';

import { useCallback, useState, type ReactNode } from 'react';

import Link from 'next/link';

import { AlertTriangle, ArrowLeft, CheckCircle2, Dna, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

import { Button, Card, Skeleton } from '@/components/ui';

import { useMyTasteDna, useSubmitTasteQuiz, useUpdateTasteDna } from '@/hooks/queries/useTasteDna';

import { toTasteDnaError } from '@/lib/api/tasteDna.api';
import { ROUTES } from '@/lib/constants';
import { isUntouchedTasteProfile, toPercent } from '@/lib/utils/tasteDnaForm';
import type {
  TasteDnaProfile,
  TasteDnaUpdatePayload,
  TasteQuizPayload,
} from '@/lib/validation/schemas/tasteDna.schema';

import { TasteDnaEditor } from './TasteDnaEditor';
import { TasteQuiz } from './TasteQuiz';

export function TasteDnaLoading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-primary-500" aria-hidden />
        Đang tải hồ sơ khẩu vị...
      </p>
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function TasteDnaLoadError({ message, onRetry, isRetrying }: { message: string; onRetry: () => void; isRetrying: boolean }) {
  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center" role="alert">
      <AlertTriangle className="h-10 w-10 text-rose-500" aria-hidden />
      <div>
        <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
          Không tải được hồ sơ khẩu vị
        </h2>
        <p className="mt-1 text-sm text-slate-500">{message}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} isLoading={isRetrying}>
        {!isRetrying && <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden />}
        Thử lại
      </Button>
    </Card>
  );
}

function formatUpdatedAt(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

/** Tóm tắt các số do BE tính (không tự tạo số liệu). */
export function TasteDnaSummary({ profile }: { profile: TasteDnaProfile }) {
  const updatedAt = formatUpdatedAt(profile.updatedAt);
  return (
    <p className="text-xs text-slate-500 dark:text-slate-400" data-testid="taste-summary">
      Độ tin cậy hồ sơ (hệ thống tính): <strong>{toPercent(profile.confidenceScore)}%</strong>
      {' · '}
      {profile.interactionCount} lượt tương tác
      {updatedAt ? ` · Cập nhật ${updatedAt}` : ''}
    </p>
  );
}

type SaveStatus = { kind: 'idle' } | { kind: 'success'; message: string } | { kind: 'error'; message: string };

interface TasteDnaSettingsProps {
  /** `false` khi chưa xác nhận đăng nhập: không gọi API. */
  enabled: boolean;
}

export function TasteDnaSettings({ enabled }: TasteDnaSettingsProps) {
  const query = useMyTasteDna(enabled);
  const update = useUpdateTasteDna();
  const quiz = useSubmitTasteQuiz();
  const [showQuiz, setShowQuiz] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<SaveStatus>({ kind: 'idle' });

  const onDirtyChange = useCallback((next: boolean) => {
    setDirty(next);
    if (next) setStatus((prev) => (prev.kind === 'success' ? { kind: 'idle' } : prev));
  }, []);

  const handleSave = (payload: TasteDnaUpdatePayload) => {
    setStatus({ kind: 'idle' });
    update.mutate(payload, {
      onSuccess: () => {
        const message = 'Đã lưu hồ sơ khẩu vị.';
        setStatus({ kind: 'success', message });
        toast.success(message);
      },
      onError: (error) => {
        const message = toTasteDnaError(error).message;
        setStatus({ kind: 'error', message: `Chưa lưu được: ${message}` });
        toast.error('Chưa lưu được hồ sơ khẩu vị', { description: message });
      },
    });
  };

  const handleQuiz = (payload: TasteQuizPayload) => {
    setStatus({ kind: 'idle' });
    quiz.mutate(payload, {
      onSuccess: () => {
        const message = 'Đã cập nhật khẩu vị theo kết quả quiz.';
        setShowQuiz(false);
        setStatus({ kind: 'success', message });
        toast.success(message);
      },
      onError: (error) => {
        const message = toTasteDnaError(error).message;
        setStatus({ kind: 'error', message: `Chưa gửi được quiz: ${message}` });
        toast.error('Chưa gửi được quiz', { description: message });
      },
    });
  };

  const header = (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <Link
          href={ROUTES.PROFILE}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Hồ sơ cá nhân
        </Link>
        <h1 className="flex items-center gap-2 font-heading text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          <Dna className="h-7 w-7 text-primary-500" aria-hidden />
          Thiết lập khẩu vị
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Hồ sơ Taste DNA giúp GastroWise gợi ý quán và lộ trình hợp khẩu vị của bạn.
        </p>
        {query.data && (
          <div className="mt-2">
            <TasteDnaSummary profile={query.data} />
          </div>
        )}
      </div>
      {query.data && !showQuiz && (
        <Button type="button" variant="outline" size="sm" onClick={() => setShowQuiz(true)}>
          <Sparkles className="mr-1.5 h-4 w-4" aria-hidden />
          Làm quiz khẩu vị
        </Button>
      )}
    </div>
  );

  let body: ReactNode;
  if (query.isError) {
    body = (
      <TasteDnaLoadError
        message={toTasteDnaError(query.error).message}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
      />
    );
  } else if (!query.data) {
    body = <TasteDnaLoading />;
  } else {
    const profile = query.data;
    const untouched = isUntouchedTasteProfile(profile);
    body = (
      <div className="space-y-6">
        {untouched && (
          <Card className="flex flex-col gap-3 border-amber-200 bg-amber-50/60 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/40 dark:bg-amber-950/20" data-testid="taste-empty-state">
            <div>
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">Bạn chưa thiết lập khẩu vị</p>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                Các giá trị bên dưới là mặc định hệ thống tạo cho tài khoản mới. Làm quiz nhanh hoặc tự chỉnh rồi bấm Lưu.
              </p>
            </div>
            {!showQuiz && (
              <Button type="button" size="sm" onClick={() => setShowQuiz(true)}>
                Làm quiz nhanh
              </Button>
            )}
          </Card>
        )}

        {status.kind === 'success' && (
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300" role="status" data-testid="taste-save-success">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {status.message}
          </p>
        )}
        {status.kind === 'error' && (
          <p className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" role="alert" data-testid="taste-save-error">
            <AlertTriangle className="h-4 w-4" aria-hidden />
            {status.message}
          </p>
        )}

        {showQuiz && (
          <TasteQuiz
            key={`quiz-${profile.updatedAt ?? ''}`}
            profile={profile}
            isSubmitting={quiz.isPending}
            hasUnsavedEdits={dirty}
            onSubmit={handleQuiz}
            onCancel={() => setShowQuiz(false)}
          />
        )}

        <TasteDnaEditor
          key={`editor-${profile.updatedAt ?? ''}-${profile.confidenceScore}`}
          profile={profile}
          isSaving={update.isPending}
          onSave={handleSave}
          onDirtyChange={onDirtyChange}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      {header}
      {body}
    </div>
  );
}
