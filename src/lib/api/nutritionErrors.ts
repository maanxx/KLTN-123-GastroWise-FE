import { NUTRITION_CONFIG, NUTRITION_CORE_NOT_FOUND_MESSAGES } from '@/lib/constants/nutrition';
import { AppError } from '@/lib/errors/AppError';

/**
 * Phân loại lỗi của Nutrition client và thông báo tiếng Việt cho người dùng.
 *
 * - Chỉ dùng câu chữ định sẵn ở đây: không hiển thị message thô của server, stack trace,
 *   URL, header hay token.
 * - `retryable`: thử lại cùng request có ý nghĩa (mạng, timeout, dịch vụ), khác lỗi đầu vào.
 */

export type NutritionErrorKind =
  | 'api_unavailable'
  | 'not_found'
  | 'unauthorized'
  | 'forbidden'
  | 'rate_limited'
  | 'service_unavailable'
  | 'server_error'
  | 'timeout'
  | 'network'
  | 'invalid_input'
  | 'invalid_response'
  | 'unknown';

/** Request nào gây lỗi: quyết định nghĩa của 404 và câu thông báo. */
export type NutritionRequestContext = 'dish_list' | 'dish' | 'ingredient' | 'portion';

export interface NutritionErrorInfo {
  kind: NutritionErrorKind;
  /** HTTP status; `null` khi không có response (mạng, timeout, lỗi phía client). */
  status: number | null;
  title: string;
  message: string;
  /** Hướng dẫn hành động tiếp theo. */
  action: string;
  retryable: boolean;
  /** Chỉ có với 429: số giây cần chờ. */
  retryAfterSeconds: number | null;
  /** Thời điểm ghi nhận lỗi (ms), để đếm ngược 429. */
  occurredAt: number;
}

/** Lỗi đã chuẩn hoá của Nutrition client, kế thừa `AppError` của app. */
export class NutritionApiError extends AppError {
  public readonly info: NutritionErrorInfo;

  constructor(info: NutritionErrorInfo) {
    super(info.status ?? 0, info.message, `NUTRITION_${info.kind.toUpperCase()}`);
    // AppError đặt prototype về AppError.prototype: đặt lại để `instanceof` lớp con đúng.
    Object.setPrototypeOf(this, NutritionApiError.prototype);
    this.name = 'NutritionApiError';
    this.info = info;
  }
}

type ErrorCopy = Pick<NutritionErrorInfo, 'title' | 'message' | 'action' | 'retryable'>;

const ERROR_COPY: Record<NutritionErrorKind, ErrorCopy> = {
  api_unavailable: {
    title: 'Tính năng tra cứu dinh dưỡng chưa khả dụng',
    message: 'Máy chủ chưa bật API dinh dưỡng hoặc tài nguyên này chưa có.',
    action: 'Vui lòng quay lại sau.',
    retryable: true,
  },
  not_found: {
    title: 'Không tìm thấy dữ liệu',
    message: 'Dữ liệu bạn chọn không có trong bộ dữ liệu dinh dưỡng.',
    action: 'Hãy chọn mục khác trong danh sách.',
    retryable: false,
  },
  unauthorized: {
    title: 'Phiên đăng nhập không hợp lệ',
    message: 'Phiên đăng nhập có thể đã hết hạn. Tra cứu dinh dưỡng không yêu cầu đăng nhập.',
    action: 'Hãy tải lại trang; nếu vẫn lỗi, hãy đăng nhập lại.',
    retryable: true,
  },
  forbidden: {
    title: 'Không có quyền truy cập',
    message: 'Bạn không có quyền truy cập dữ liệu này.',
    action: 'Nếu bạn cho rằng đây là nhầm lẫn, hãy liên hệ quản trị viên.',
    retryable: false,
  },
  rate_limited: {
    title: 'Bạn đang tra cứu quá nhanh',
    message: 'Hệ thống giới hạn số lần tra cứu mỗi phút để giữ dịch vụ ổn định.',
    action: 'Vui lòng chờ hết thời gian rồi thử lại.',
    retryable: true,
  },
  service_unavailable: {
    title: 'Dịch vụ dinh dưỡng tạm thời không khả dụng',
    message: 'Máy chủ có thể đang khởi động hoặc dịch vụ dinh dưỡng chưa được bật.',
    action: 'Vui lòng thử lại sau ít phút.',
    retryable: true,
  },
  server_error: {
    title: 'Máy chủ gặp lỗi',
    message: 'Đã xảy ra lỗi khi xử lý yêu cầu tra cứu dinh dưỡng.',
    action: 'Vui lòng thử lại sau.',
    retryable: true,
  },
  timeout: {
    title: 'Máy chủ phản hồi quá lâu',
    message: 'Máy chủ có thể đang khởi động lại (thường mất khoảng 30 giây).',
    action: 'Vui lòng đợi một lát rồi thử lại.',
    retryable: true,
  },
  network: {
    title: 'Không kết nối được tới máy chủ',
    message: 'Không nhận được phản hồi từ máy chủ.',
    action: 'Hãy kiểm tra kết nối mạng rồi thử lại.',
    retryable: true,
  },
  invalid_input: {
    title: 'Yêu cầu không hợp lệ',
    message: 'Mã món ăn hoặc nguyên liệu không hợp lệ.',
    action: 'Hãy chọn lại từ danh sách.',
    retryable: false,
  },
  invalid_response: {
    title: 'Dữ liệu không hợp lệ',
    message: 'Dữ liệu dinh dưỡng nhận được không đúng định dạng nên không được hiển thị.',
    action: 'Hãy thử lại; nếu lỗi lặp lại, vui lòng báo cho nhóm phát triển.',
    retryable: true,
  },
  unknown: {
    title: 'Đã xảy ra lỗi',
    message: 'Không thể tải dữ liệu dinh dưỡng.',
    action: 'Vui lòng thử lại.',
    retryable: true,
  },
};

/** Câu riêng theo ngữ cảnh, đè lên câu chung ở trên. */
function contextualCopy(
  kind: NutritionErrorKind,
  context: NutritionRequestContext,
): Partial<ErrorCopy> {
  if (kind === 'not_found' && (context === 'dish' || context === 'portion')) {
    return {
      title: 'Không tìm thấy món ăn',
      message: 'Món ăn này không có trong dữ liệu dinh dưỡng.',
      action: 'Hãy chọn một món khác trong danh sách.',
    };
  }
  if (kind === 'not_found' && context === 'ingredient') {
    return {
      title: 'Không tìm thấy nguyên liệu',
      message: 'Nguyên liệu này không có trong dữ liệu dinh dưỡng.',
      action: 'Hãy chọn nguyên liệu khác.',
    };
  }
  if (kind === 'invalid_input' && context === 'portion') {
    return {
      title: 'Khẩu phần không hợp lệ',
      message: 'Máy chủ không chấp nhận khẩu phần này.',
      action: 'Hãy kiểm tra lại số gram, cỡ hoặc số phần.',
    };
  }
  return {};
}

export function buildNutritionError(
  kind: NutritionErrorKind,
  context: NutritionRequestContext,
  options: { status?: number | null; retryAfterSeconds?: number | null; now?: number } = {},
): NutritionErrorInfo {
  return {
    kind,
    status: options.status ?? null,
    ...ERROR_COPY[kind],
    ...contextualCopy(kind, context),
    retryAfterSeconds: kind === 'rate_limited' ? (options.retryAfterSeconds ?? null) : null,
    occurredAt: options.now ?? Date.now(),
  };
}

/** Mốc (ms) được phép thử lại sau 429; lỗi khác → `null`. */
export function rateLimitDeadline(error: NutritionErrorInfo): number | null {
  if (error.kind !== 'rate_limited' || error.retryAfterSeconds === null) return null;
  return error.occurredAt + error.retryAfterSeconds * 1000;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function serverMessage(data: unknown): string {
  const message = asRecord(data)?.message;
  return typeof message === 'string' ? message : '';
}

/** Đọc header từ object thường hoặc `AxiosHeaders` (có `get`). */
function readHeader(headers: unknown, name: string): unknown {
  const record = asRecord(headers);
  if (!record) return undefined;
  const getter = record.get;
  if (typeof getter === 'function') {
    return (getter as (key: string) => unknown).call(headers, name);
  }
  return record[name] ?? record[name.toLowerCase()];
}

function clampRetryAfter(seconds: number): number {
  return Math.min(Math.max(Math.ceil(seconds), 1), NUTRITION_CONFIG.MAX_RETRY_AFTER_SECONDS);
}

/**
 * Thời gian chờ sau 429: ưu tiên `retryAfterSeconds` trong body của Core (trình duyệt
 * thường không đọc được header `Retry-After` qua CORS), sau đó header, cuối cùng mặc định.
 */
export function resolveRetryAfterSeconds(response: Record<string, unknown>): number {
  const fromBody = asRecord(response.data)?.retryAfterSeconds;
  if (typeof fromBody === 'number' && Number.isFinite(fromBody) && fromBody > 0) {
    return clampRetryAfter(fromBody);
  }
  const header = readHeader(response.headers, 'retry-after');
  const fromHeader = typeof header === 'string' ? Number(header.trim()) : Number.NaN;
  if (Number.isFinite(fromHeader) && fromHeader > 0) {
    return clampRetryAfter(fromHeader);
  }
  return NUTRITION_CONFIG.DEFAULT_RETRY_AFTER_SECONDS;
}

/** 404 của Core có hai nghĩa: món/nguyên liệu không có, hoặc route chưa có trên máy chủ. */
function isEntityNotFound(context: NutritionRequestContext, message: string): boolean {
  if (context === 'dish' || context === 'portion') {
    return message.startsWith(NUTRITION_CORE_NOT_FOUND_MESSAGES.DISH);
  }
  if (context === 'ingredient') {
    return message.startsWith(NUTRITION_CORE_NOT_FOUND_MESSAGES.INGREDIENT);
  }
  return false;
}

function kindFromStatus(
  status: number,
  context: NutritionRequestContext,
  data: unknown,
): NutritionErrorKind {
  if (status === 404) {
    return isEntityNotFound(context, serverMessage(data)) ? 'not_found' : 'api_unavailable';
  }
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 429) return 'rate_limited';
  if (status === 400 || status === 413 || status === 422) return 'invalid_input';
  if (status === 502 || status === 503 || status === 504) return 'service_unavailable';
  if (status >= 500) return 'server_error';
  return 'unknown';
}

/**
 * Chuẩn hoá lỗi (axios hoặc lỗi bất kỳ) thành `NutritionErrorInfo`.
 * Lỗi đã chuẩn hoá (`NutritionApiError`) giữ nguyên.
 */
export function classifyNutritionError(
  error: unknown,
  context: NutritionRequestContext,
  now: number = Date.now(),
): NutritionErrorInfo {
  if (error instanceof NutritionApiError) return error.info;

  const err = asRecord(error) ?? {};
  const response = asRecord(err.response);
  const status = response && typeof response.status === 'number' ? response.status : null;

  if (!response || status === null) {
    const code = typeof err.code === 'string' ? err.code : '';
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
      return buildNutritionError('timeout', context, { now });
    }
    if (code === 'ERR_CANCELED') {
      return buildNutritionError('unknown', context, { now });
    }
    return buildNutritionError('network', context, { now });
  }

  const kind = kindFromStatus(status, context, response.data);
  return buildNutritionError(kind, context, {
    status,
    retryAfterSeconds: kind === 'rate_limited' ? resolveRetryAfterSeconds(response) : null,
    now,
  });
}
