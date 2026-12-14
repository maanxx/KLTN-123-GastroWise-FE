/**
 * Hằng số cho trang Thiết lập khẩu vị (Taste DNA), Core `/api/v1/taste-dna/*`.
 *
 * Nguồn (BE `9b494df`, `apps/core-service/src/taste-dna/`):
 * - 6 chiều khẩu vị 0–1 và `budgetPreference ∈ {budget, medium, fine_dining}`: `UpdateTasteDnaDto`;
 * - các giá trị quiz: `TasteQuizDto` và bảng quy đổi trong `TasteDnaService.submitQuiz`.
 *
 * Danh sách ẩm thực và chế độ ăn dùng ĐÚNG chuỗi của Mobile (`src/app/profile/taste-dna.tsx`),
 * để Web và Mobile cùng ghi một bộ giá trị vào cùng hồ sơ.
 */

export const TASTE_DIMENSIONS = [
  { key: 'spicy', label: 'Cay nồng' },
  { key: 'sweet', label: 'Ngọt ngào' },
  { key: 'sour', label: 'Chua thanh' },
  { key: 'salty', label: 'Mặn mà' },
  { key: 'umami', label: 'Đậm đà (umami)' },
  { key: 'bitter', label: 'Đắng nhẹ' },
] as const;

export type TasteDimensionKey = (typeof TASTE_DIMENSIONS)[number]['key'];

/** Gợi ý ẩm thực (giống Mobile). Người dùng vẫn thêm được món hoặc ẩm thực khác. */
export const TASTE_CUISINE_OPTIONS = [
  'Món Việt Truyền Thống',
  'Lẩu & Nướng Hàn/Nhật',
  'Hải Sản Tươi Sống',
  'Đồ Ăn Chay',
  'Cà Phê & Trà Sữa',
  'Món Âu & Pizza',
  'Món Thái Cay',
  'Dimsum & Điểm Tâm',
] as const;

/**
 * Chế độ ăn (giống Mobile), lưu vào `dietaryRestrictions`.
 * Bộ gợi ý quán (AI `recommender.py`) hiện chỉ lọc theo giá trị chứa "chay"/"vegan"/"vegetarian",
 * "không cay" hoặc "halal"; các giá trị khác chỉ được lưu.
 */
export const TASTE_DIETARY_OPTIONS = [
  'Ăn thuần chay (Vegan)',
  'Không cay',
  'Không mì chính / Bột ngọt',
  'Dị ứng hải sản',
  'Ít đường / Low-carb',
  'Kiêng dầu mỡ',
] as const;

export const TASTE_BUDGET_OPTIONS = [
  { value: 'budget', label: 'Bình dân' },
  { value: 'medium', label: 'Tầm trung' },
  { value: 'fine_dining', label: 'Cao cấp' },
] as const;

export type TasteBudgetPreference = (typeof TASTE_BUDGET_OPTIONS)[number]['value'];

export const TASTE_QUIZ_SPICY_OPTIONS = [
  { value: 'none', label: 'Không ăn cay' },
  { value: 'mild', label: 'Cay nhẹ' },
  { value: 'medium', label: 'Cay vừa' },
  { value: 'hot', label: 'Cay nhiều' },
  { value: 'extreme', label: 'Siêu cay' },
] as const;

export const TASTE_QUIZ_SWEET_OPTIONS = [
  { value: 'low', label: 'Ít ngọt' },
  { value: 'moderate', label: 'Ngọt vừa' },
  { value: 'high', label: 'Rất hảo ngọt' },
] as const;

export const TASTE_QUIZ_SAVORY_OPTIONS = [
  { value: 'light', label: 'Thanh đạm' },
  { value: 'balanced', label: 'Cân bằng' },
  { value: 'rich_umami', label: 'Đậm đà' },
] as const;

export type TasteQuizSpicyLevel = (typeof TASTE_QUIZ_SPICY_OPTIONS)[number]['value'];
export type TasteQuizSweetTooth = (typeof TASTE_QUIZ_SWEET_OPTIONS)[number]['value'];
export type TasteQuizSavoryPreference = (typeof TASTE_QUIZ_SAVORY_OPTIONS)[number]['value'];

/** Giới hạn nhập liệu phía Web (BE không giới hạn): tránh danh sách quá dài hoặc chuỗi rác. */
export const TASTE_LIST_LIMITS = {
  MAX_ITEMS: 30,
  MAX_ITEM_LENGTH: 60,
} as const;

/** Bước của thanh trượt; giá trị gửi lên được làm tròn 2 chữ số (giống Mobile). */
export const TASTE_SLIDER_STEP = 0.05;
