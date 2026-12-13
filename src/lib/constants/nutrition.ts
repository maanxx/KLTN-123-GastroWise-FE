/**
 * Hằng số cho tính năng Tra cứu dinh dưỡng (AI Nutrition, nghiệp vụ B).
 *
 * Giới hạn khớp contract Core N3a (`/api/v1/nutrition/*`) và AI N2b.
 * Không chứa secret, URL hay key: Nutrition client chỉ gọi Core qua gateway công khai.
 */
export const NUTRITION_CONFIG = {
  /**
   * Timeout riêng của Nutrition client (Q173), không đổi timeout chung 15 giây của app.
   * Render free tier cold start đo được 28–33 giây; Core gọi AI tối đa 10 giây.
   */
  REQUEST_TIMEOUT_MS: 35_000,

  /** Đang tải lâu hơn mốc này thì hiện gợi ý "máy chủ có thể đang khởi động". */
  SLOW_LOADING_HINT_MS: 8_000,

  /** Dữ liệu dinh dưỡng gần như tĩnh: giữ cache 5 phút để tiết kiệm rate limit (Q162). */
  STALE_TIME_MS: 5 * 60 * 1000,

  /** Chỉ tự thử lại 1 lần cho lỗi mạng, timeout, 5xx. Không bao giờ tự thử lại 4xx/429. */
  MAX_AUTO_RETRIES: 1,
  RETRY_DELAY_MS: 1_500,

  /** 429 không kèm thời gian chờ thì dùng cửa sổ rate limit của Core (60 giây). */
  DEFAULT_RETRY_AFTER_SECONDS: 60,
  MAX_RETRY_AFTER_SECONDS: 3_600,

  /** Rate limit của Core theo IP và route (Q162). Chỉ dùng để ghi chú trên giao diện. */
  RATE_LIMIT_GET_PER_MINUTE: 60,
  RATE_LIMIT_PORTION_PER_MINUTE: 30,

  /** Khẩu phần: cùng quy tắc `PortionRequest` của AI và Core. */
  PORTION_MAX_GRAMS: 5_000,
  PORTION_MIN_COUNT: 1,
  PORTION_MAX_COUNT: 50,

  /** `dishKey`, `ingredientId` hợp lệ theo Core/AI. */
  KEY_PATTERN: /^[a-z0-9_]{1,64}$/,

  /** Tên query trên URL để mở thẳng một món (`/ai-nutri?dish=pho_bo`). */
  DISH_QUERY_PARAM: 'dish',
} as const;

/** Thông báo 404 của Core khi món/nguyên liệu không có trong dữ liệu (N3a `nutrition.service.ts`). */
export const NUTRITION_CORE_NOT_FOUND_MESSAGES = {
  DISH: 'Không tìm thấy món ăn trong dữ liệu dinh dưỡng',
  INGREDIENT: 'Không tìm thấy nguyên liệu trong dữ liệu dinh dưỡng',
} as const;
