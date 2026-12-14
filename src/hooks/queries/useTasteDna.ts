import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { tasteDnaApi } from '@/lib/api/tasteDna.api';
import {
  tasteDnaQuery,
  tasteDnaUpdateMutation,
  tasteQuizMutation,
} from '@/lib/api/tasteDnaQueries';

/**
 * Hooks Thiết lập khẩu vị (Core `/api/v1/taste-dna/*`). Cấu hình nằm ở `tasteDnaQueries.ts`.
 * `enabled = false` khi chưa xác nhận đăng nhập: không gọi `GET /me` (vì GET này có thể tạo hồ sơ).
 */

export function useMyTasteDna(enabled = true) {
  return useQuery(tasteDnaQuery(tasteDnaApi, enabled));
}

export function useUpdateTasteDna() {
  const client = useQueryClient();
  return useMutation(tasteDnaUpdateMutation(tasteDnaApi, client));
}

export function useSubmitTasteQuiz() {
  const client = useQueryClient();
  return useMutation(tasteQuizMutation(tasteDnaApi, client));
}
