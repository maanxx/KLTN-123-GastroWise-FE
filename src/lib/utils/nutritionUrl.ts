import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';

/**
 * Đồng bộ món đang chọn với URL (`/ai-nutri?dish=pho_bo`) để chia sẻ link.
 * Chỉ nhận `dish_key` đúng định dạng Core; giá trị khác bị bỏ qua.
 */

export function readDishKeyFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get(NUTRITION_CONFIG.DISH_QUERY_PARAM);
  return value !== null && NUTRITION_CONFIG.KEY_PATTERN.test(value) ? value : null;
}

/** Trả đường dẫn tương đối (pathname + search + hash) sau khi đặt/xoá `?dish=`. */
export function buildPathWithDishKey(href: string, dishKey: string | null): string {
  const url = new URL(href);
  if (dishKey) {
    url.searchParams.set(NUTRITION_CONFIG.DISH_QUERY_PARAM, dishKey);
  } else {
    url.searchParams.delete(NUTRITION_CONFIG.DISH_QUERY_PARAM);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
