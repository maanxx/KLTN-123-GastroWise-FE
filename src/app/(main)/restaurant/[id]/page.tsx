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
import { toRestaurantDetail } from '@/lib/utils/restaurantDetail';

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

  const restaurant = toRestaurantDetail(apiRestaurant, menu, reviews);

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
