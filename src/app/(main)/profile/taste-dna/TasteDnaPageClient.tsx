'use client';

import { useEffect } from 'react';

import { useRouter } from 'next/navigation';

import { TasteDnaSettings } from '@/components/features/taste-dna';

import { ROUTES } from '@/lib/constants';
import { getAuthToken } from '@/lib/utils/storage';

import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Trang `/profile/taste-dna` chỉ dành cho người đã đăng nhập (giống `/profile`).
 * Chỉ gọi `GET /taste-dna/me` sau khi store đã hydrate và có token, vì GET này có thể
 * tạo hồ sơ mặc định trên BE.
 */
export function TasteDnaPageClient() {
  const router = useRouter();
  const { isAuthenticated, _hasHydrated } = useAuthStore();
  const hasToken = _hasHydrated ? Boolean(getAuthToken()) : false;
  const canLoad = _hasHydrated && isAuthenticated && hasToken;

  useEffect(() => {
    if (_hasHydrated && (!isAuthenticated || !getAuthToken())) {
      router.replace(ROUTES.LOGIN);
    }
  }, [_hasHydrated, isAuthenticated, router]);

  return (
    <div className="min-h-screen bg-primary-50/30 pb-24 pt-8 dark:bg-transparent">
      <div className="container-app">
        <TasteDnaSettings enabled={canLoad} />
      </div>
    </div>
  );
}
