/**
 * Các hàm thuần (không React) dùng để HIỂN THỊ Restaurant Card.
 * Không thay đổi dữ liệu gốc từ backend: mọi hàm chỉ đọc input và trả về giá trị mới.
 *
 * Lưu ý: chỉ import bằng đường dẫn tương đối để chạy được trong `npm test`
 * (node --test không hiểu alias `@/`).
 */
import { APP_CONFIG } from '../constants/app';
import {
  RESTAURANT_CARD,
  RESTAURANT_STATUSES,
  type RestaurantStatus,
} from '../constants/restaurant-card';

/** Khoá so sánh tag: chuẩn hoá Unicode + chữ thường, để "ĐỒ CHAY" trùng "đồ chay". */
function toTagKey(tag: string): string {
  return tag.normalize('NFC').toLocaleLowerCase(APP_CONFIG.LOCALE);
}

/**
 * Đọc tags từ mọi dạng backend/store đang trả về:
 * - Core DTO và favorites aggregate: chuỗi "Món Việt, Phở, Ăn Sáng";
 * - store favorites local: mảng mà mỗi phần tử có thể là chuỗi nối bằng dấu phẩy.
 * Bỏ phần rỗng và tag trùng (không phân biệt hoa thường), giữ thứ tự xuất hiện đầu tiên.
 */
export function parseRestaurantTags(raw: unknown): string[] {
  const pieces: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value !== 'string') return;
    for (const piece of value.split(',')) {
      const trimmed = piece.trim();
      if (trimmed) pieces.push(trimmed);
    }
  };

  if (Array.isArray(raw)) {
    raw.forEach(collect);
  } else {
    collect(raw);
  }

  const seen = new Set<string>();
  return pieces.filter((tag) => {
    const key = toTagKey(tag);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface DisplayTags {
  visible: string[];
  hidden: string[];
}

/**
 * Chọn tối đa `maxVisible` tag để hiển thị, phần còn lại vào `hidden` (hiện dạng "+N").
 * Thứ tự ưu tiên (ổn định, không hardcode theo nhà hàng):
 *   1. tag trùng với bộ lọc người dùng đang chọn (`priorityTags`);
 *   2. tag cụ thể (giữ thứ tự backend trả về);
 *   3. tag chung chung trong `RESTAURANT_CARD.GENERIC_TAGS` (xếp cuối, không bị bỏ).
 */
export function selectDisplayTags(
  tags: string[],
  options: { maxVisible?: number; priorityTags?: string[] } = {},
): DisplayTags {
  const maxVisible = Math.max(0, options.maxVisible ?? RESTAURANT_CARD.MAX_VISIBLE_TAGS);
  const priorityKeys = new Set((options.priorityTags ?? []).map(toTagKey));
  const genericKeys = new Set<string>(RESTAURANT_CARD.GENERIC_TAGS.map(toTagKey));

  const rankOf = (tag: string): number => {
    const key = toTagKey(tag);
    if (priorityKeys.has(key)) return 0;
    if (genericKeys.has(key)) return 2;
    return 1;
  };

  const ordered = tags
    .map((tag, index) => ({ tag, index, rank: rankOf(tag) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.tag);

  return {
    visible: ordered.slice(0, maxVisible),
    hidden: ordered.slice(maxVisible),
  };
}

/**
 * Trạng thái hoạt động theo schema Core, chỉ khi dữ liệu THỰC SỰ có giá trị hợp lệ.
 * `status` null/thiếu vẫn lọt qua danh sách công khai (`publicVisibilityFilter`) nhưng
 * không có nghĩa quán đã được xác minh đang hoạt động, nên không suy ra `open`.
 * Thiếu, rỗng hoặc giá trị lạ đều trả về `null` để card không hiển thị badge.
 */
export function resolveRestaurantStatus(raw: unknown): RestaurantStatus | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  return (RESTAURANT_STATUSES as readonly string[]).includes(normalized)
    ? (normalized as RestaurantStatus)
    : null;
}

/**
 * Điểm đánh giá để hiển thị (thang 5). Giữ nguyên quy tắc cũ của card:
 * điểm > 5 được coi là thang 10 và chia đôi. Không có điểm hợp lệ thì trả `null`.
 */
export function resolveDisplayRating(...candidates: unknown[]): number | null {
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null || candidate === '') continue;
    const value = Number(candidate);
    if (!Number.isFinite(value) || value <= 0) continue;
    return Math.min(5, value > 5 ? value / 2 : value);
  }
  return null;
}

/**
 * Điểm của một quán (thang 5) theo DTO Core, hoặc `null` khi quán chưa có điểm thật.
 * Core đánh dấu "chưa có điểm" bằng `ratingSource: 'none'` hoặc `ratingScale: 'default'`
 * và khi đó vẫn gửi điểm trung tính 3.0: không được hiển thị con số này (phiên 52, R01/Q184).
 */
export function resolveRestaurantRating(restaurant: unknown): number | null {
  if (!restaurant || typeof restaurant !== 'object') return null;
  const r = restaurant as Record<string, unknown>;
  if (r.ratingSource === 'none' || r.ratingScale === 'default') return null;
  return resolveDisplayRating(r.diemTrungBinh, r.rating, r.rating_avg);
}

// Cùng tuỳ chọn với `formatCurrency` (src/lib/utils/format.ts) để định dạng tiền nhất quán.
const currencyFormatter = new Intl.NumberFormat(APP_CONFIG.LOCALE, {
  style: 'currency',
  currency: APP_CONFIG.CURRENCY,
  maximumFractionDigits: 0,
});
const numberFormatter = new Intl.NumberFormat(APP_CONFIG.LOCALE, { maximumFractionDigits: 0 });

// Một số tiền: "30.000", "30,000", "30000" hoặc "30k" / "30 nghìn".
const PRICE_TOKEN = /(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(k|nghìn|ngàn)?/gi;
const MIN_PLAUSIBLE_PRICE = 1_000;

/**
 * Định dạng khoảng giá về một kiểu thống nhất, ví dụ "30.000 – 150.000 ₫".
 * Chỉ đổi cách hiển thị. Nếu không đọc chắc chắn được (nhiều hơn 2 số, số quá nhỏ,
 * khoảng ngược) thì trả lại nguyên văn chuỗi backend thay vì đoán.
 */
export function formatPriceRange(raw: unknown): string | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? currencyFormatter.format(raw) : null;
  }
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;

  const amounts: number[] = [];
  PRICE_TOKEN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PRICE_TOKEN.exec(text)) !== null) {
    const base = Number(match[1].replace(/[.,]/g, ''));
    amounts.push(match[2] ? base * 1_000 : base);
  }

  const readable =
    amounts.length >= 1 &&
    amounts.length <= 2 &&
    amounts.every((amount) => Number.isFinite(amount) && amount >= MIN_PLAUSIBLE_PRICE);
  if (!readable) return text;

  const [low, high] = amounts;
  if (high === undefined || high === low) return currencyFormatter.format(low);
  if (high < low) return text;
  return `${numberFormatter.format(low)} – ${currencyFormatter.format(high)}`;
}
