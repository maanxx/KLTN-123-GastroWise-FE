/**
 * Phiên 52 (R01): store Yêu thích (localStorage `gastrowise-favorites-storage`) từng được khởi tạo
 * sẵn 2 quán mẫu với ảnh stock và điểm 4.8/4.9. Bản lưu cũ (version 0) vẫn còn trong trình duyệt
 * của người dùng, nên khi nâng lên version 1 thì bỏ đúng 2 mục đó.
 *
 * Module thuần (không zustand, không localStorage) để chạy được trong `npm test`.
 */

export interface StoredFavorite {
  id: string;
  name: string;
  [key: string]: unknown;
}

/** id + tên của 2 quán mẫu từng được khởi tạo sẵn (bản lưu cũ, version 0). */
export const LEGACY_SEEDED_FAVORITES: ReadonlyArray<{ id: string; name: string }> = [
  { id: '6a7d8da3c8148b897824b164', name: 'Phở Thìn Bờ Hồ - Chi Nhánh Đặc Biệt' },
  { id: '6a7d8da3c8148b897824b11b', name: 'Cơm Tấm Ba Gái - Sài Gòn Chuẩn Vị' },
];

/**
 * Chỉ bỏ mục trùng CẢ id lẫn tên mẫu; mục người dùng tự thêm (tên lấy từ API) được giữ nguyên.
 * Bản lưu hỏng (không phải object / `favorites` không phải mảng) → danh sách rỗng.
 */
export function migrateFavoritesStorage<T extends StoredFavorite>(
  persisted: unknown,
  version: number,
): { favorites: T[] } {
  const state = (persisted && typeof persisted === 'object' ? persisted : {}) as {
    favorites?: unknown;
  };
  const list = Array.isArray(state.favorites) ? (state.favorites as T[]) : [];
  if (version >= 1) return { ...state, favorites: list };
  const favorites = list.filter(
    (f) => !LEGACY_SEEDED_FAVORITES.some((seed) => seed.id === f?.id && seed.name === f?.name),
  );
  return { ...state, favorites };
}
