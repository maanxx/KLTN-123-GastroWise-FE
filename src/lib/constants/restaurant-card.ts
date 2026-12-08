/**
 * Cấu hình hiển thị cho Restaurant Card.
 * Chỉ ảnh hưởng cách HIỂN THỊ, không thay đổi dữ liệu tags từ backend.
 */
export const RESTAURANT_CARD = {
  // Số tag tối đa hiển thị trên card, phần còn lại gom thành "+N"
  MAX_VISIBLE_TAGS: 3,

  /**
   * Tag quá chung chung, ít giá trị khi người dùng lướt danh sách.
   * Không bị ẩn: chỉ được xếp sau các tag cụ thể hơn (so sánh không phân biệt hoa thường).
   */
  GENERIC_TAGS: ['đồ ăn', 'nhà hàng', 'quán ăn', 'restaurant', 'food'],
} as const;

/** Trạng thái hoạt động của nhà hàng theo schema Core (`open` | `closed` | `pending`). */
export const RESTAURANT_STATUSES = ['open', 'closed', 'pending'] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];
