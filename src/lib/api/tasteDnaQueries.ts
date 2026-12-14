import { mutationOptions, queryOptions, type QueryClient } from '@tanstack/react-query';

import { TasteDnaApiError, type TasteDnaApi } from '@/lib/api/tasteDna.api';
import type {
  TasteDnaProfile,
  TasteDnaUpdatePayload,
  TasteQuizPayload,
} from '@/lib/validation/schemas/tasteDna.schema';

/**
 * Cấu hình React Query cho Taste DNA, tách khỏi hook để kiểm thử với QueryClient thật.
 * - Cache theo key riêng; sau khi lưu thành công, cache được thay bằng ĐÚNG hồ sơ BE trả về
 *   (không ghi giá trị form vào cache), nên tải lại trang hiển thị đúng dữ liệu đã lưu.
 * - Lưu thất bại: cache giữ nguyên, không có thông báo thành công.
 * - Không tự thử lại lỗi 4xx hay dữ liệu sai; lỗi mạng/5xx thử lại 1 lần (chỉ cho GET).
 *   Mutation không tự thử lại (PATCH làm tăng độ tin cậy mỗi lần gọi).
 */

export const tasteDnaQueryKeys = {
  all: ['taste-dna'] as const,
  mine: () => ['taste-dna', 'me'] as const,
};

const RETRYABLE_KINDS = ['network', 'timeout', 'server_error'] as const;

export function shouldRetryTasteDnaRequest(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  return (
    error instanceof TasteDnaApiError &&
    (RETRYABLE_KINDS as readonly string[]).includes(error.kind)
  );
}

export function tasteDnaQuery(api: TasteDnaApi, enabled = true) {
  return queryOptions({
    queryKey: tasteDnaQueryKeys.mine(),
    queryFn: ({ signal }) => api.getMine({ signal }),
    enabled,
    staleTime: 60_000,
    retry: shouldRetryTasteDnaRequest,
    refetchOnWindowFocus: false,
  });
}

export function tasteDnaUpdateMutation(api: TasteDnaApi, client: QueryClient) {
  return mutationOptions<TasteDnaProfile, TasteDnaApiError, TasteDnaUpdatePayload>({
    mutationKey: [...tasteDnaQueryKeys.all, 'update'],
    mutationFn: (payload) => api.updateMine(payload),
    retry: false,
    onSuccess: (saved) => {
      client.setQueryData(tasteDnaQueryKeys.mine(), saved);
    },
  });
}

export function tasteQuizMutation(api: TasteDnaApi, client: QueryClient) {
  return mutationOptions<TasteDnaProfile, TasteDnaApiError, TasteQuizPayload>({
    mutationKey: [...tasteDnaQueryKeys.all, 'quiz'],
    mutationFn: (payload) => api.submitQuiz(payload),
    retry: false,
    onSuccess: (saved) => {
      client.setQueryData(tasteDnaQueryKeys.mine(), saved);
    },
  });
}
