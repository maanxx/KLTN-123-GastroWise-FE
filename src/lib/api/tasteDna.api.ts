import { axiosClient } from '@/lib/api/axiosClient';
import {
  tasteDnaProfileSchema,
  tasteDnaUpdateSchema,
  tasteQuizSchema,
  type TasteDnaProfile,
  type TasteDnaUpdatePayload,
  type TasteQuizPayload,
} from '@/lib/validation/schemas/tasteDna.schema';

/**
 * API Taste DNA của Core (cần đăng nhập, `JwtAuthGuard`):
 * - `GET /taste-dna/me`: lấy hồ sơ. LƯU Ý: nếu user chưa có hồ sơ, BE TẠO hồ sơ mặc định và lưu DB.
 * - `PATCH /taste-dna/me`: cập nhật một phần (`UpdateTasteDnaDto`); BE tăng `confidenceScore` +0.1.
 * - `POST /taste-dna/quiz`: quiz ban đầu (`TasteQuizDto`); BE ghi đè cay/ngọt/đậm đà, đặt độ tin cậy 0.55.
 *
 * Dùng `axiosClient` chung (gắn Bearer token; 401 → về `/login`), vì trang này chỉ dành cho
 * người đã đăng nhập. `axiosClient` trả thẳng `response.data` và khi lỗi thì reject bằng body lỗi
 * của BE (`{ statusCode, message, error }`) hoặc lỗi axios gốc (mạng, timeout).
 *
 * Mọi payload được kiểm bằng schema `.strict()` trước khi gửi; mọi response được kiểm trước khi tới UI.
 */

export const TASTE_DNA_ENDPOINTS = {
  me: '/taste-dna/me',
  quiz: '/taste-dna/quiz',
} as const;

export interface TasteDnaHttp {
  get(url: string, config?: { signal?: AbortSignal }): Promise<unknown>;
  patch(url: string, body: unknown): Promise<unknown>;
  post(url: string, body: unknown): Promise<unknown>;
}

export interface TasteDnaApi {
  getMine(options?: { signal?: AbortSignal }): Promise<TasteDnaProfile>;
  updateMine(payload: TasteDnaUpdatePayload): Promise<TasteDnaProfile>;
  submitQuiz(payload: TasteQuizPayload): Promise<TasteDnaProfile>;
}

export type TasteDnaErrorKind =
  | 'invalid_request'
  | 'invalid_response'
  | 'unauthorized'
  | 'not_found'
  | 'server_error'
  | 'timeout'
  | 'network'
  | 'unknown';

export class TasteDnaApiError extends Error {
  constructor(
    readonly kind: TasteDnaErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    // Khi biên dịch xuống ES5, lớp con của Error mất prototype: đặt lại để `instanceof` đúng.
    Object.setPrototypeOf(this, TasteDnaApiError.prototype);
    this.name = 'TasteDnaApiError';
  }
}

const MESSAGES: Record<TasteDnaErrorKind, string> = {
  invalid_request: 'Dữ liệu khẩu vị không hợp lệ.',
  invalid_response: 'Máy chủ trả về dữ liệu khẩu vị không đúng định dạng.',
  unauthorized: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  not_found: 'Không tìm thấy hồ sơ khẩu vị của tài khoản này.',
  server_error: 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.',
  timeout: 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
  network: 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.',
  unknown: 'Đã xảy ra lỗi. Vui lòng thử lại.',
};

function backendMessage(message: unknown): string | null {
  if (Array.isArray(message)) {
    const joined = message.filter((m) => typeof m === 'string' && m.trim()).join(', ');
    return joined || null;
  }
  return typeof message === 'string' && message.trim() ? message : null;
}

/** Chuyển lỗi do `axiosClient` reject thành `TasteDnaApiError` có thông báo tiếng Việt. */
export function toTasteDnaError(error: unknown): TasteDnaApiError {
  if (error instanceof TasteDnaApiError) return error;
  const err = (error ?? {}) as {
    statusCode?: unknown;
    message?: unknown;
    code?: unknown;
    response?: { status?: unknown };
  };
  const status =
    typeof err.statusCode === 'number'
      ? err.statusCode
      : typeof err.response?.status === 'number'
        ? err.response.status
        : undefined;

  if (status === 400) {
    const detail = backendMessage(err.message);
    return new TasteDnaApiError(
      'invalid_request',
      detail ? `${MESSAGES.invalid_request} (${detail})` : MESSAGES.invalid_request,
      status,
    );
  }
  if (status === 401) return new TasteDnaApiError('unauthorized', MESSAGES.unauthorized, status);
  if (status === 404) return new TasteDnaApiError('not_found', MESSAGES.not_found, status);
  if (status !== undefined && status >= 500) {
    return new TasteDnaApiError('server_error', MESSAGES.server_error, status);
  }
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
    return new TasteDnaApiError('timeout', MESSAGES.timeout);
  }
  if (err.code === 'ERR_NETWORK') return new TasteDnaApiError('network', MESSAGES.network);
  return new TasteDnaApiError('unknown', MESSAGES.unknown, status);
}

function parseProfile(body: unknown): TasteDnaProfile {
  const parsed = tasteDnaProfileSchema.safeParse(body);
  if (!parsed.success) {
    throw new TasteDnaApiError('invalid_response', MESSAGES.invalid_response);
  }
  return parsed.data;
}

async function call(request: () => Promise<unknown>): Promise<TasteDnaProfile> {
  let body: unknown;
  try {
    body = await request();
  } catch (error) {
    throw toTasteDnaError(error);
  }
  return parseProfile(body);
}

export function createTasteDnaApi(http: TasteDnaHttp): TasteDnaApi {
  return {
    getMine: (options) =>
      call(() =>
        http.get(TASTE_DNA_ENDPOINTS.me, options?.signal ? { signal: options.signal } : undefined),
      ),

    updateMine: async (payload) => {
      const checked = tasteDnaUpdateSchema.safeParse(payload);
      if (!checked.success || Object.keys(checked.data).length === 0) {
        throw new TasteDnaApiError('invalid_request', MESSAGES.invalid_request);
      }
      return call(() => http.patch(TASTE_DNA_ENDPOINTS.me, checked.data));
    },

    submitQuiz: async (payload) => {
      const checked = tasteQuizSchema.safeParse(payload);
      if (!checked.success) {
        throw new TasteDnaApiError('invalid_request', MESSAGES.invalid_request);
      }
      return call(() => http.post(TASTE_DNA_ENDPOINTS.quiz, checked.data));
    },
  };
}

/** `axiosClient` đã có interceptor trả `response.data`, nên kết quả là body JSON. */
const axiosTasteDnaHttp: TasteDnaHttp = {
  get: (url, config) => axiosClient.get(url, config) as Promise<unknown>,
  patch: (url, body) => axiosClient.patch(url, body) as Promise<unknown>,
  post: (url, body) => axiosClient.post(url, body) as Promise<unknown>,
};

export const tasteDnaApi = createTasteDnaApi(axiosTasteDnaHttp);
