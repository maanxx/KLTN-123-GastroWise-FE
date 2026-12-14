'use client';

import { useState } from 'react';
import { Clock, MapPin, Phone, Wallet } from 'lucide-react';

import { Card } from '@/components/ui';
import { BookingModal } from './BookingModal';
import {
  RESTAURANT_MISSING_LABELS,
  toTelHref,
  type RestaurantDetail,
} from '@/lib/utils/restaurantDetail';

import dynamic from 'next/dynamic';

const RestaurantMap = dynamic(() => import('./RestaurantMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[250px] w-full rounded-xl mt-6 bg-slate-100 flex items-center justify-center border border-slate-200">
      <div className="h-8 w-8 rounded-full border-4 border-primary-200 border-t-primary-500 animate-spin"></div>
    </div>
  ),
});

interface RestaurantInfoProps {
  restaurant: RestaurantDetail;
}

export function RestaurantInfo({ restaurant }: RestaurantInfoProps) {
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const telHref = toTelHref(restaurant.phone);
  const hoursText =
    restaurant.openTime && restaurant.closeTime
      ? `${restaurant.openTime} - ${restaurant.closeTime}`
      : restaurant.openingHoursText;

  return (
    <>
    <Card className="p-6 md:p-8">
      <h2 className="font-heading text-xl font-bold text-slate-900 dark:text-white mb-4">
        Giới thiệu chung
      </h2>
      <p className="text-slate-600 dark:text-slate-300 mb-8 leading-relaxed whitespace-pre-wrap">
        {restaurant.description || 'Quán chưa có phần giới thiệu.'}
      </p>

      <div className="flex flex-col space-y-6">
        {/* Bản đồ thật bằng Leaflet */}
        {restaurant.lat && restaurant.lng && (
          <RestaurantMap 
            lat={restaurant.lat} 
            lng={restaurant.lng} 
            name={restaurant.name} 
          />
        )}

        <div className="space-y-4">
          {/* Địa chỉ */}
          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
            <div>
              {restaurant.address ? (
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {restaurant.address}
                </p>
              ) : (
                <p className="text-sm text-slate-500">{RESTAURANT_MISSING_LABELS.address}</p>
              )}
            </div>
          </div>

          {/* Giờ mở cửa */}
          <div className="flex items-start gap-3">
            <Clock className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
            <div>
              {hoursText ? (
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{hoursText}</p>
              ) : (
                <p className="text-sm text-slate-500">{RESTAURANT_MISSING_LABELS.hours}</p>
              )}
              {/* Only the stored status; opening hours alone do not tell whether it is open now. */}
              {restaurant.status === 'open' && (
                <p className="text-xs text-green-600 font-medium mt-1">Đang hoạt động</p>
              )}
              {restaurant.status === 'closed' && (
                <p className="text-xs text-rose-600 font-medium mt-1">Đã đóng cửa</p>
              )}
            </div>
          </div>

          {/* Liên hệ */}
          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
            <div>
              {restaurant.phone && telHref ? (
                <a
                  href={telHref}
                  className="text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
                >
                  {restaurant.phone}
                </a>
              ) : restaurant.phone ? (
                // Số không đúng định dạng: vẫn hiện nguyên văn nhưng không tạo link gọi.
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{restaurant.phone}</p>
              ) : (
                <p className="text-sm text-slate-500">{RESTAURANT_MISSING_LABELS.phone}</p>
              )}
            </div>
          </div>

          {/* Mức giá */}
          <div className="flex items-start gap-3">
            <Wallet className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
            <div>
              {restaurant.priceRange ? (
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {restaurant.priceRange}
                </p>
              ) : (
                <p className="text-sm text-slate-500">{RESTAURANT_MISSING_LABELS.price}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Nút Đặt món */}
      <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
        {restaurant.shopeeUrl ? (
          <a 
            href={restaurant.shopeeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition-all hover:scale-[1.02] hover:shadow-xl active:scale-95"
          >
            Đặt món ngay (ShopeeFood)
          </a>
        ) : (
          <button 
            onClick={() => setIsBookingModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-500/25 transition-all hover:scale-[1.02] hover:shadow-xl active:scale-95"
          >
            Đặt món ngay
          </button>
        )}
        <p className="mt-3 text-center text-xs text-slate-500">Giao hàng nhanh chóng tận nơi</p>
      </div>
    </Card>
    <BookingModal 
      isOpen={isBookingModalOpen} 
      onClose={() => setIsBookingModalOpen(false)} 
      restaurantName={restaurant.name} 
    />
    </>
  );
}
