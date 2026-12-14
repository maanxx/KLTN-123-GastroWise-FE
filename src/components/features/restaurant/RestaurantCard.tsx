'use client';

import React, { useState, useEffect } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { BadgeCheck, Clock, Heart, MapPin, Navigation, Star, Wallet } from 'lucide-react';
import { toast } from 'sonner';

import { Card } from '@/components/ui';

import { useGetFavorites, useToggleFavorite } from '@/hooks/queries/useFavorite';
import { useTranslation } from '@/hooks/useTranslation';

import type { Restaurant } from '@/lib/api/restaurant.api';
import type { RestaurantStatus } from '@/lib/constants/restaurant-card';
import { cn, formatDistance } from '@/lib/utils';
import {
  formatPriceRange,
  parseRestaurantTags,
  resolveRestaurantRating,
  resolveRestaurantStatus,
} from '@/lib/utils/restaurantCard';
import { getRestaurantUrl } from '@/lib/utils/slug';

import { useAuthStore } from '@/stores/useAuthStore';
import { useFavoritesStore } from '@/stores/useFavoritesStore';

import { RestaurantCardTags } from './RestaurantCardTags';

interface RestaurantCardProps {
  restaurant: Restaurant;
  /** Bộ lọc tag đang chọn (chuỗi "a, b"): tag trùng sẽ được ưu tiên hiển thị trên card. */
  activeTags?: string;
}

// Màu và nhãn cho badge trạng thái hoạt động (theo `status` của Core, không phải giờ mở cửa).
const STATUS_BADGE_STYLES: Record<
  RestaurantStatus,
  { badge: string; dot: string; fallback: string }
> = {
  open: { badge: 'bg-white/90 text-slate-800', dot: 'bg-emerald-500', fallback: 'Đang hoạt động' },
  closed: { badge: 'bg-rose-600/95 text-white', dot: 'bg-white', fallback: 'Đã đóng cửa' },
  pending: { badge: 'bg-amber-500/95 text-white', dot: 'bg-white', fallback: 'Chờ duyệt' },
};

export const RestaurantCard: React.FC<RestaurantCardProps> = ({ restaurant, activeTags }) => {
  const { isAuthenticated } = useAuthStore();
  const { data: favorites } = useGetFavorites();
  const toggleMutation = useToggleFavorite();
  const { t } = useTranslation();
  const toggleLocalFavorite = useFavoritesStore((state) => state.toggleFavorite);
  const isLocalFavorite = useFavoritesStore((state) =>
    state.isFavorite((restaurant as any)._id || restaurant.id),
  );

  const [isFavorited, setIsFavorited] = useState(false);

  const rId = (restaurant as any)._id || restaurant.id;
  const name: string = ((restaurant as any).tenQuan || restaurant.name || '').trim();
  const displayName = name || t('restaurantCard.noName', 'Chưa có tên nhà hàng');
  const address = (restaurant as any).diaChi || restaurant.address;
  const priceRange = (restaurant as any).priceRange || restaurant.priceRange;
  const isVerified = Boolean((restaurant as any).isVerified);
  const isFeatured = Boolean((restaurant as any).isFeatured);
  const status = resolveRestaurantStatus((restaurant as any).status);

  useEffect(() => {
    if (favorites) {
      setIsFavorited(favorites.some((f: any) => (f.id || f._id) === rId));
    } else {
      setIsFavorited(isLocalFavorite);
    }
  }, [favorites, rId, isLocalFavorite]);

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const newFavState = toggleLocalFavorite({
      id: rId,
      // Phiên 52 (R01/Q184): chỉ lưu dữ liệu thật, không lưu địa chỉ/giá/điểm/tag mặc định.
      name,
      address: address || '',
      priceRange: priceRange || undefined,
      rating: resolveRestaurantRating(restaurant) ?? undefined,
      tags: parseRestaurantTags((restaurant as any).tags || restaurant.cuisine),
    });

    setIsFavorited(newFavState);
    if (isAuthenticated) {
      toggleMutation.mutate(rId, {
        onSuccess: (data) => {
          toast.success(
            data?.message ||
              (newFavState
                ? `Đã thêm "${name}" vào danh sách Yêu thích!`
                : `Đã xoá "${name}" khỏi danh sách Yêu thích.`),
          );
        },
        onError: () => {
          setIsFavorited(!newFavState);
          toast.error('Không thể đồng bộ mục Yêu thích với máy chủ.');
        },
      });
    } else if (newFavState) {
      toast.success(`Đã thêm "${name}" vào danh sách Yêu thích!`);
    } else {
      toast.info(`Đã xoá "${name}" khỏi danh sách Yêu thích.`);
    }
  };
  // No stock photo: a restaurant without its own image shows a neutral placeholder.
  const imageSrc: string | null = (restaurant as any).avatarUrl || restaurant.cover_image || null;
  const openingTime = (restaurant as any).openingTime || restaurant.openingTime;

  const rating = resolveRestaurantRating(restaurant);
  const reviewsCount = Number((restaurant as any).reviewsCount) || 0;
  const formattedPrice = formatPriceRange(priceRange);
  const distanceMeters = Number(restaurant.distance_m);
  const hasDistance = Number.isFinite(distanceMeters) && distanceMeters > 0;
  const statusStyle = status ? STATUS_BADGE_STYLES[status] : null;

  return (
    <Link
      href={getRestaurantUrl(restaurant)}
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
    >
      <Card className="flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
        {/* Ảnh: tỷ lệ cố định để mọi card trong lưới/slider cao bằng nhau */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={displayName}
              fill
              className={cn(
                'object-cover transition-transform duration-500 group-hover:scale-105',
                status === 'closed' && 'grayscale',
              )}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-400 dark:text-slate-500"
              role="img"
              aria-label={`${displayName}: ${t('restaurantCard.noImage', 'Chưa có ảnh')}`}
            >
              {t('restaurantCard.noImage', 'Chưa có ảnh')}
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent" />

          {/* Trạng thái hoạt động + AI đề xuất (góc trên trái) */}
          <div className="absolute left-2.5 top-2.5 z-10 flex max-w-[calc(100%-3.75rem)] flex-wrap gap-1">
            {statusStyle && status && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 shadow-sm backdrop-blur-sm',
                  statusStyle.badge,
                )}
              >
                <span
                  className={cn('h-1.5 w-1.5 rounded-full', statusStyle.dot)}
                  aria-hidden="true"
                />
                {t(`restaurantCard.status.${status}`, statusStyle.fallback)}
              </span>
            )}
            {isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/95 px-2 py-0.5 text-[11px] font-semibold leading-4 text-white shadow-sm backdrop-blur-sm">
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                {t('restaurantCard.featured', 'Nổi bật')}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-pressed={isFavorited}
            aria-label={
              isFavorited
                ? t('restaurantCard.removeFavorite', 'Bỏ khỏi yêu thích')
                : t('restaurantCard.addFavorite', 'Thêm vào yêu thích')
            }
            className={cn(
              'absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
              isFavorited
                ? 'bg-white text-red-500 shadow-md'
                : 'bg-black/30 text-white hover:bg-black/50 hover:text-red-400',
            )}
          >
            <Heart className={cn('h-[18px] w-[18px]', isFavorited && 'fill-red-500')} />
          </button>

          {rating !== null && (
            <div
              className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-white backdrop-blur-sm"
              aria-label={`${t('restaurantCard.rating', 'Điểm đánh giá')} ${rating.toFixed(1)}/5`}
            >
              <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" aria-hidden="true" />
              <span className="text-xs font-semibold">{rating.toFixed(1)}</span>
              {reviewsCount > 0 && (
                <span className="text-[11px] text-white/80">
                  ({reviewsCount}
                  <span className="sr-only"> {t('restaurantCard.reviews', 'lượt đánh giá')}</span>)
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
          {/* Tên: tối đa 2 dòng, luôn giữ chiều cao 2 dòng để card thẳng hàng */}
          <div className="flex items-start gap-1">
            <h3
              className="line-clamp-2 min-h-[2.5rem] flex-1 font-heading text-[15px] font-semibold leading-5 text-slate-900 dark:text-slate-100"
              title={displayName}
            >
              {displayName}
            </h3>
            {isVerified && (
              <span
                className="mt-0.5 flex-shrink-0"
                title={t('restaurantCard.verified', 'Quán uy tín')}
              >
                <BadgeCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span className="sr-only">{t('restaurantCard.verified', 'Quán uy tín')}</span>
              </span>
            )}
          </div>

          {/* Tag: tối đa 3 + "+N", 1 dòng cố định */}
          <RestaurantCardTags
            rawTags={(restaurant as any).tags || restaurant.cuisine}
            activeTags={activeTags}
          />

          {/* Địa chỉ: 1 dòng */}
          <p
            className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-500 dark:text-slate-400"
            title={address || undefined}
          >
            <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" aria-hidden="true" />
            <span className="sr-only">{t('restaurantCard.address', 'Địa chỉ')}: </span>
            <span className="truncate">
              {address || t('restaurantCard.noAddress', 'Đang cập nhật địa chỉ')}
            </span>
          </p>

          {openingTime && (
            <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" aria-hidden="true" />
              <span className="sr-only">{t('restaurantCard.openingTime', 'Giờ mở cửa')}: </span>
              <span className="truncate">{openingTime}</span>
            </p>
          )}

          {/* Giá + khoảng cách: dồn xuống đáy card; thiếu giá thì ghi "Chưa có thông tin giá" (Q112) */}
          <div className="mt-auto flex min-w-0 items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[13px] dark:border-slate-800">
            {formattedPrice ? (
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <Wallet className="h-3.5 w-3.5 flex-shrink-0 text-primary-600" aria-hidden="true" />
                <span className="sr-only">{t('restaurantCard.price', 'Mức giá')}: </span>
                <span className="truncate">{formattedPrice}</span>
              </span>
            ) : (
              <span className="flex min-w-0 items-center gap-1.5 text-slate-400 dark:text-slate-500">
                <Wallet className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {t('restaurantCard.noPrice', 'Chưa có thông tin giá')}
                </span>
              </span>
            )}
            {hasDistance && (
              <span className="flex flex-shrink-0 items-center gap-1 font-medium text-primary-600">
                <Navigation className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">{t('restaurantCard.distance', 'Khoảng cách')}: </span>
                {formatDistance(distanceMeters)}
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
};
