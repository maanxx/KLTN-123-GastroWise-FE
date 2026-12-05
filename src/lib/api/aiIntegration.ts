/**
 * Chuẩn hoá response và lỗi của các API tích hợp AI (Core `restaurants`):
 * - `POST /restaurants/search-by-image`
 * - `GET  /restaurants/weather-recommend`
 *
 * Nguyên tắc: không tự tạo dữ liệu (món ăn, độ tin cậy, dinh dưỡng, thời tiết).
 * Trường nào Backend không trả hoặc sai kiểu thì để `null`, để UI hiển thị
 * trạng thái rỗng/lỗi thay vì số liệu giả.
 *
 * File này không import alias `@/` để chạy được với `node --test`.
 */

/** Giới hạn của Core (`MAX_FOOD_IMAGE_BYTES`), dưới `client_max_body_size 10M` của gateway. */
export const MAX_FOOD_IMAGE_BYTES = 8 * 1024 * 1024;

/** MIME Core chấp nhận cho `search-by-image`. */
export const ALLOWED_FOOD_IMAGE_MIME = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

/** Giá trị cho thuộc tính `accept` của input file. */
export const FOOD_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface FoodNutrition {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  servingDesc: string | null;
}

export interface RecognizedFood {
  kind: 'recognized';
  foodName: string;
  /** Độ tin cậy 0..1 do AI trả; `null` nếu Backend không có. */
  confidence: number | null;
  /** `false` khi AI nhận ra món nhưng dưới ngưỡng tin cậy. */
  isConfident: boolean;
  nutrition: FoodNutrition | null;
  englishName: string | null;
  similarDishes: string[];
  touristGuide: string | null;
  restaurants: unknown[];
}

export interface UnrecognizedFood {
  kind: 'unrecognized';
  message: string;
  confidence: number | null;
}

export type ImageSearchResult = RecognizedFood | UnrecognizedFood;

export const DEFAULT_UNRECOGNIZED_MESSAGE = 'Không nhận diện được món ăn trong ảnh';

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Dinh dưỡng theo schema AI `NutritionInfo` (calories, protein_g, carbs_g, fat_g, serving_desc).
 * Thiếu bất kỳ chỉ số chính nào thì coi như không có dữ liệu dinh dưỡng.
 */
export function parseFoodNutrition(raw: unknown): FoodNutrition | null {
  const obj = asRecord(raw);
  if (!obj) return null;
  const calories = finiteNumber(obj.calories);
  const proteinG = finiteNumber(obj.protein_g);
  const carbsG = finiteNumber(obj.carbs_g);
  const fatG = finiteNumber(obj.fat_g);
  if (calories === null || proteinG === null || carbsG === null || fatG === null) {
    return null;
  }
  return { calories, proteinG, carbsG, fatG, servingDesc: nonEmptyString(obj.serving_desc) };
}

/**
 * Parse body 201 của `POST /restaurants/search-by-image`.
 * Không nhận diện được (`detectedFood: null`) → `unrecognized`, không có món mặc định.
 */
export function parseImageSearchResponse(raw: unknown): ImageSearchResult {
  const body = asRecord(raw) ?? {};
  const confidenceRaw = finiteNumber(body.confidence);
  const confidence =
    confidenceRaw !== null && confidenceRaw >= 0 && confidenceRaw <= 1 ? confidenceRaw : null;
  const foodName = nonEmptyString(body.detectedFood);

  if (!foodName) {
    return {
      kind: 'unrecognized',
      message: nonEmptyString(body.message) ?? DEFAULT_UNRECOGNIZED_MESSAGE,
      confidence,
    };
  }

  return {
    kind: 'recognized',
    foodName,
    confidence,
    isConfident: body.isConfident !== false,
    nutrition: parseFoodNutrition(body.nutrition),
    englishName: nonEmptyString(body.englishName),
    similarDishes: Array.isArray(body.similarDishes)
      ? body.similarDishes.filter((d): d is string => nonEmptyString(d) !== null)
      : [],
    touristGuide: nonEmptyString(body.touristGuide),
    restaurants: Array.isArray(body.data) ? body.data : [],
  };
}

/** Kiểm tra trước khi upload, khớp quy tắc 400/413 của Core. Trả thông báo lỗi hoặc `null`. */
export function validateFoodImageFile(file: { type?: string; size?: number }): string | null {
  const type = (file.type || '').toLowerCase();
  if (!(ALLOWED_FOOD_IMAGE_MIME as readonly string[]).includes(type)) {
    return 'Định dạng ảnh không được hỗ trợ (chỉ nhận JPEG, PNG, WEBP)';
  }
  if (typeof file.size === 'number' && file.size > MAX_FOOD_IMAGE_BYTES) {
    return 'Ảnh vượt quá dung lượng cho phép (tối đa 8MB)';
  }
  if (file.size === 0) {
    return 'Tệp ảnh rỗng, vui lòng chọn ảnh khác';
  }
  return null;
}

export type AiErrorKind = 'invalid_input' | 'too_large' | 'unavailable' | 'network' | 'unknown';

export interface AiRequestError {
  kind: AiErrorKind;
  status: number | null;
  message: string;
  /** Thử lại cùng request có ý nghĩa (dịch vụ/mạng), khác với lỗi dữ liệu đầu vào. */
  retryable: boolean;
}

const DEFAULT_ERROR_MESSAGES: Record<AiErrorKind, string> = {
  invalid_input: 'Dữ liệu gửi lên không hợp lệ',
  too_large: 'Ảnh vượt quá dung lượng cho phép (tối đa 8MB)',
  unavailable: 'Dịch vụ AI tạm thời không khả dụng, vui lòng thử lại sau',
  network: 'Không thể kết nối tới máy chủ, vui lòng kiểm tra mạng và thử lại',
  unknown: 'Đã xảy ra lỗi không mong muốn, vui lòng thử lại',
};

function extractServerMessage(data: unknown): string | null {
  const obj = asRecord(data);
  if (!obj) return null;
  const msg = obj.message;
  if (Array.isArray(msg)) {
    const joined = msg.filter((m) => nonEmptyString(m) !== null).join(', ');
    return joined || null;
  }
  return nonEmptyString(msg);
}

/**
 * Phân loại lỗi axios theo contract Core (BE #51):
 * 400 dữ liệu sai, 413 ảnh quá lớn, 503/5xx dịch vụ AI lỗi, không có response = mạng/timeout.
 */
export function classifyAiRequestError(error: unknown): AiRequestError {
  const err = asRecord(error) ?? {};
  const response = asRecord(err.response);
  const status = response ? finiteNumber(response.status) : null;
  const serverMessage = response ? extractServerMessage(response.data) : null;

  let kind: AiErrorKind;
  if (status === null) {
    kind = err.code === 'ERR_CANCELED' ? 'unknown' : 'network';
  } else if (status === 413) {
    kind = 'too_large';
  } else if (status === 400 || status === 422) {
    kind = 'invalid_input';
  } else if (status >= 500) {
    kind = 'unavailable';
  } else {
    kind = 'unknown';
  }

  // Thông báo 5xx từ gateway (HTML/proxy) không có message: dùng câu mặc định.
  const message = serverMessage ?? DEFAULT_ERROR_MESSAGES[kind];
  return {
    kind,
    status,
    message,
    retryable: kind === 'unavailable' || kind === 'network' || kind === 'unknown',
  };
}

export interface WeatherInfo {
  temperature: number;
  conditionText: string | null;
  bannerTitle: string | null;
  bannerDesc: string | null;
  weatherType: string | null;
}

export interface WeatherRecommendation {
  weather: WeatherInfo;
  restaurants: unknown[];
}

/**
 * Parse body 200 của `GET /restaurants/weather-recommend` (`{ weather, data, total }`).
 * Không có nhiệt độ hợp lệ → `null` (UI báo lỗi, không tự điền nhiệt độ).
 */
export function parseWeatherRecommendation(raw: unknown): WeatherRecommendation | null {
  const body = asRecord(raw);
  const weather = body ? asRecord(body.weather) : null;
  if (!body || !weather) return null;
  const temperature = finiteNumber(weather.temperature);
  if (temperature === null) return null;
  return {
    weather: {
      temperature,
      conditionText: nonEmptyString(weather.condition_text),
      bannerTitle: nonEmptyString(weather.banner_title),
      bannerDesc: nonEmptyString(weather.banner_desc),
      weatherType: nonEmptyString(weather.weather_type),
    },
    restaurants: Array.isArray(body.data) ? body.data : [],
  };
}

/** Tên quán trong DTO Core (`name`) hoặc bản ghi gốc (`tenQuan`). */
export function getRestaurantDisplayName(restaurant: unknown): string | null {
  const obj = asRecord(restaurant);
  if (!obj) return null;
  return nonEmptyString(obj.name) ?? nonEmptyString(obj.tenQuan);
}
