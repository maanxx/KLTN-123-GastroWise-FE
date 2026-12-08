'use client';

import React from 'react';

import { useTranslation } from '@/hooks/useTranslation';

import { parseRestaurantTags, selectDisplayTags } from '@/lib/utils/restaurantCard';

interface RestaurantCardTagsProps {
  /** Tags gốc từ backend/store (chuỗi "a, b" hoặc mảng). Không bị sửa. */
  rawTags: unknown;
  /** Bộ lọc tag đang chọn: tag trùng được ưu tiên hiển thị. */
  activeTags?: string;
}

/**
 * Dòng tag của Restaurant Card: luôn 1 dòng (chiều cao cố định kể cả khi không có tag),
 * tối đa 3 tag; tag dài tự co lại, phần còn lại gom thành "+N" (luôn hiện đủ).
 */
export const RestaurantCardTags: React.FC<RestaurantCardTagsProps> = ({ rawTags, activeTags }) => {
  const { t } = useTranslation();
  const { visible, hidden } = selectDisplayTags(parseRestaurantTags(rawTags), {
    priorityTags: parseRestaurantTags(activeTags),
  });
  const hiddenLabel = hidden.map((tag) => t(`tag.${tag}`, tag)).join(', ');

  return (
    <div className="flex h-6 min-w-0 items-center gap-1.5">
      {visible.map((tag) => (
        <span
          key={tag}
          title={t(`tag.${tag}`, tag)}
          className="min-w-0 truncate rounded-md bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-700 dark:bg-primary-500/10 dark:text-primary-400"
        >
          {t(`tag.${tag}`, tag)}
        </span>
      ))}
      {hidden.length > 0 && (
        <span
          title={hiddenLabel}
          className="flex-shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          +{hidden.length}
          <span className="sr-only">
            {' '}
            {t('restaurantCard.moreTags', 'Thêm {count} tag khác').replace(
              '{count}',
              String(hidden.length),
            )}
            : {hiddenLabel}
          </span>
        </span>
      )}
    </div>
  );
};
