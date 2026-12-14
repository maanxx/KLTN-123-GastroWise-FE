import { formatPriceRange, resolveRestaurantRating } from './restaurantCard';

/**
 * Trang chi tiết quán chỉ hiển thị dữ liệu có thật: thiếu dữ liệu thì trả `null` / chuỗi rỗng
 * để giao diện ghi "chưa có", không thay bằng ảnh stock, điểm 5.0, giờ 08:00–22:00 hay ngày hôm nay.
 */
export interface DetailMenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
}

export interface DetailReview {
  id: string;
  author: string;
  rating: number | null;
  date: string;
  content: string;
  aiSentimentLabel: string | null;
}

export interface RestaurantDetail {
  id: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  coverImage: string | null;
  rating: number | null;
  reviewCount: number;
  cuisineTypes: string[];
  description: string;
  phone: string | null;
  /** Khoảng giá đã định dạng, hoặc `null` khi Core không có giá (phiên 52, Q112). */
  priceRange: string | null;
  shopeeUrl: string | null;
  openTime: string | null;
  closeTime: string | null;
  /** Giờ mở cửa nguyên văn khi không đọc được dạng "HH:MM - HH:MM", để không làm mất dữ liệu thật. */
  openingHoursText: string | null;
  status: string | null;
  isVerified: boolean;
  isFeatured: boolean;
  menu: DetailMenuItem[];
  reviews: DetailReview[];
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Nhãn khi thiếu dữ liệu (phiên 52, Q112): trung tính, không bịa giá trị thay thế. */
export const RESTAURANT_MISSING_LABELS = {
  name: 'Chưa có tên nhà hàng',
  address: 'Chưa có địa chỉ',
  price: 'Chưa có thông tin giá',
  hours: 'Chưa có giờ hoạt động',
  phone: 'Chưa có số điện thoại',
} as const;

/**
 * Số dùng để gọi: 8–15 chữ số, cho phép `+` ở đầu và khoảng trắng, `.`, `-`, `()`.
 * Không hợp lệ hoặc thiếu → `null` (không dựng link `tel:` từ dữ liệu rỗng).
 */
export function normalizePhoneForDial(value: unknown): string | null {
  const t = text(value);
  if (!t || !/^\+?[\d\s.\-()]+$/.test(t)) return null;
  const digits = t.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  return t.startsWith('+') ? `+${digits}` : digits;
}

export function toTelHref(phone: unknown): string | null {
  const dial = normalizePhoneForDial(phone);
  return dial ? `tel:${dial}` : null;
}

/** "07:00 - 21:30" → ["07:00", "21:30"]; anything else → nulls. */
export function parseOpeningHours(value: unknown): [string | null, string | null] {
  const match = /^\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\s*$/.exec(text(value));
  return match ? [match[1], match[2]] : [null, null];
}

export function parseTags(tags: unknown): string[] {
  const list = Array.isArray(tags) ? tags.map(String) : typeof tags === 'string' ? tags.split(',') : [];
  return list.map((t) => t.trim()).filter(Boolean);
}

/** A 1..5 star score, or null when the review carries none. */
export function reviewRating(...candidates: unknown[]): number | null {
  for (const c of candidates) {
    if (c === undefined || c === null || c === '') continue;
    const v = Number(c);
    if (Number.isFinite(v) && v >= 1 && v <= 5) return v;
  }
  return null;
}

export function formatReviewDate(value: unknown, locale = 'vi-VN'): string {
  if (!value) return '';
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale);
}

function shopeeUrl(urlGoc: unknown): string | null {
  const u = text(urlGoc);
  if (!u) return null;
  return u.startsWith('http') ? u : `https://shopeefood.vn${u.startsWith('/') ? '' : '/'}${u}`;
}

export function toRestaurantDetail(api: any, menu: any[] = [], reviews: any[] = []): RestaurantDetail {
  const rawHours = text(api.openingTime) || text(api.gioMoCua) || text(api.openingHours);
  const [openTime, closeTime] = parseOpeningHours(rawHours);
  return {
    id: String(api._id || api.id),
    name: text(api.tenQuan) || text(api.name),
    address: text(api.diaChi) || text(api.address),
    lat: api.lat,
    lng: api.lon ?? api.lng,
    coverImage: text(api.avatarUrl) || text(api.cover_image) || null,
    rating: resolveRestaurantRating(api),
    reviewCount: Math.max(0, Number(api.reviewsCount) || 0),
    cuisineTypes: parseTags(api.tags),
    description: text(api.description),
    phone: text(api.contactPhone) || text(api.phone) || null,
    priceRange: formatPriceRange(text(api.giaCa) || text(api.priceRange)),
    shopeeUrl: shopeeUrl(api.urlGoc),
    openTime,
    closeTime,
    openingHoursText: openTime && closeTime ? null : rawHours || null,
    status: text(api.status) || null,
    isVerified: Boolean(api.isVerified),
    isFeatured: Boolean(api.isFeatured),
    menu: menu.map((item) => ({
      id: String(item._id || item.id),
      name: item.name,
      description: item.description,
      price: Number(item.price),
      image: text(item.image) || text(item.image_url),
      isAvailable: item.isAvailable !== false,
      isFeatured: Boolean(item.isFeatured),
      isPopular: Boolean(item.isPopular),
    })),
    reviews: reviews.map((rev) => ({
      id: String(rev._id || rev.id),
      author: text(rev.userName) || text(rev.userId?.username) || text(rev.full_name) || 'Khách hàng',
      rating: reviewRating(rev.rating, rev.diemReview),
      date: formatReviewDate(rev.createdAt || rev.created_at),
      content: text(rev.comment) || text(rev.noiDung),
      aiSentimentLabel: text(rev.aiSentimentLabel) || null,
    })),
  };
}

/** Average of the reviews that carry a score, or null. */
export function averageReviewRating(reviews: { rating: number | null }[]): number | null {
  const scores = reviews.map((r) => r.rating).filter((r): r is number => r !== null);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

export type Sentiment = 'positive' | 'neutral' | 'negative';

export function sentimentOf(label: string | null | undefined): Sentiment | null {
  const l = text(label).toUpperCase();
  if (!l) return null;
  if (l === 'LABEL_2' || l.includes('POS')) return 'positive';
  if (l === 'LABEL_1' || l.includes('NEU')) return 'neutral';
  if (l === 'LABEL_0' || l.includes('NEG')) return 'negative';
  return null;
}

export interface SentimentSummary {
  labelled: number;
  total: number;
  positivePercent: number;
  neutralPercent: number;
  negativePercent: number;
}

/** Shares computed only from reviews that carry a sentiment label (never from star ratings). */
export function summarizeSentiment(reviews: { aiSentimentLabel?: string | null }[]): SentimentSummary | null {
  const counts = { positive: 0, neutral: 0, negative: 0 };
  for (const r of reviews) {
    const s = sentimentOf(r.aiSentimentLabel);
    if (s) counts[s]++;
  }
  const labelled = counts.positive + counts.neutral + counts.negative;
  if (!labelled) return null;
  const positivePercent = Math.round((counts.positive / labelled) * 100);
  const neutralPercent = Math.round((counts.neutral / labelled) * 100);
  return {
    labelled,
    total: reviews.length,
    positivePercent,
    neutralPercent,
    negativePercent: 100 - positivePercent - neutralPercent,
  };
}
