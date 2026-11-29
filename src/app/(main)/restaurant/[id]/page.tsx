'use client';

import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  RestaurantHero,
  RestaurantInfo,
  RestaurantMenu,
  RestaurantReviews,
} from '@/components/features/restaurant';
import { useGetRestaurantById, useGetRestaurantMenu } from '@/hooks/queries/useRestaurants';
import { useGetReviews } from '@/hooks/queries/useReviews';
import { extractObjectId } from '@/lib/api/config';

export default function RestaurantDetailPage({ params }: { params: { id: string } }) {
  const cleanId = extractObjectId(params.id);
  const { data: restaurantResponse, isLoading: isResLoading, isError: isResError } = useGetRestaurantById(cleanId);
  const { data: menuData, isLoading: isMenuLoading } = useGetRestaurantMenu(cleanId);
  const { data: reviewsData, isLoading: isReviewsLoading } = useGetReviews(cleanId);

  // Extract from Axios Response
  const apiRestaurant: any = (restaurantResponse as any)?.data || restaurantResponse;
  const menu: any[] = (menuData as any)?.data || menuData || [];
  const reviews: any[] = (reviewsData as any)?.data || reviewsData || [];

  const isLoading = isResLoading || isMenuLoading || isReviewsLoading;
  const isError = isResError;

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (isError || !apiRestaurant || (!apiRestaurant.id && !apiRestaurant._id)) {
    notFound();
  }

  const [openTime, closeTime] = apiRestaurant.openingTime ? apiRestaurant.openingTime.split(' - ') : ['08:00', '22:00'];

  const restaurant: any = {
    id: apiRestaurant._id || apiRestaurant.id,
    name: apiRestaurant.tenQuan || apiRestaurant.name,
    address: apiRestaurant.diaChi || apiRestaurant.address,
    lat: apiRestaurant.lat,
    lng: apiRestaurant.lon || apiRestaurant.lng,
    coverImage: apiRestaurant.avatarUrl || apiRestaurant.cover_image || `https://picsum.photos/seed/${apiRestaurant._id}/1200/500`,
    rating: apiRestaurant.diemTrungBinh 
      ? (Number(apiRestaurant.diemTrungBinh) > 5 
          ? (Number(apiRestaurant.diemTrungBinh) / 2).toFixed(1) 
          : Number(apiRestaurant.diemTrungBinh).toFixed(1)) 
      : '5.0',
    cuisineTypes: Array.isArray(apiRestaurant.tags)
      ? apiRestaurant.tags.map((t: any) => String(t).trim())
      : typeof apiRestaurant.tags === 'string'
      ? apiRestaurant.tags.split(',').map((t: string) => t.trim())
      : ['Nhà hàng'],
    description: apiRestaurant.description || '',
    phone: apiRestaurant.contactPhone || 'Đang cập nhật',
    shopeeUrl: apiRestaurant.urlGoc 
      ? (apiRestaurant.urlGoc.startsWith('http') ? apiRestaurant.urlGoc : `https://shopeefood.vn${apiRestaurant.urlGoc.startsWith('/') ? '' : '/'}${apiRestaurant.urlGoc}`) 
      : null,
    openTime: openTime,
    closeTime: closeTime,
    status: apiRestaurant.status || 'open',
    isVerified: Boolean(apiRestaurant.isVerified),
    isFeatured: Boolean(apiRestaurant.isFeatured),
    menu: menu.length > 0 ? menu.map((item: any) => ({
      id: item._id || item.id,
      name: item.name,
      description: item.description,
      price: Number(item.price),
      image: item.image || item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80',
      isAvailable: item.isAvailable !== false,
      isFeatured: Boolean(item.isFeatured),
      isPopular: Boolean(item.isPopular),
    })) : [],
    reviews: reviews.length > 0 ? reviews.map((rev: any) => ({
      id: rev._id || rev.id,
      author: rev.userName || rev.userId?.username || rev.full_name || 'Khách hàng',
      userAvatar: rev.userId?.picture || rev.avatar_url || `https://ui-avatars.com/api/?name=${rev.userName || rev.full_name || 'U'}`,
      rating: Number(rev.rating || rev.diemReview || 5),
      date: new Date(rev.createdAt || rev.created_at || Date.now()).toLocaleDateString('vi-VN'),
      content: rev.comment || rev.noiDung,
    })) : [],
  };

  return (
    <div className="min-h-screen bg-primary-50/30 pb-24 dark:bg-transparent">
      {/* Nút Back về khám phá */}
      <div className="absolute left-4 top-24 z-20 sm:left-8">
        <Link 
          href="/explore" 
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-md transition-colors hover:bg-white/40 border border-white/30 shadow-lg"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
      </div>

      <RestaurantHero restaurant={restaurant} />
      
      <div className="container-app relative z-10 -mt-10 max-w-5xl">
        <div className="grid grid-cols-1 gap-8 items-start lg:grid-cols-3">
          {/* Main Content (Trái 2 phần) */}
          <div className="lg:col-span-2">
            <RestaurantMenu 
              menu={restaurant.menu} 
              restaurantId={restaurant.id} 
              restaurantName={restaurant.name} 
            />
            <RestaurantReviews 
              reviews={restaurant.reviews} 
              restaurantId={restaurant.id || cleanId}
              restaurantName={restaurant.name}
            />
          </div>

          {/* Sidebar Info (Phải 1 phần) */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <RestaurantInfo restaurant={restaurant} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
