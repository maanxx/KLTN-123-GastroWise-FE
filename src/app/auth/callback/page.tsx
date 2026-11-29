'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/useAuthStore';
import { axiosClient } from '@/lib/api/axiosClient';
import { broadcastAuthEvent, removeAuthToken, setAuthToken } from '@/lib/utils/storage';

function AuthCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setLoginState = useAuthStore((state) => state.login);

  useEffect(() => {
    const accessToken = searchParams.get('accessToken') || searchParams.get('token');
    const refreshToken = searchParams.get('refreshToken');

    if (accessToken) {
      setAuthToken(accessToken, true);
      if (refreshToken && typeof window !== 'undefined') {
        localStorage.setItem('refreshToken', refreshToken);
      }

      axiosClient
        .get('/auth/profile')
        .then((user: any) => {
          setLoginState(user);
          broadcastAuthEvent('LOGIN', user?.id || user?._id);
          toast.success('Đăng nhập thành công!');
          router.push('/');
        })
        .catch(() => {
          removeAuthToken();
          toast.error('Có lỗi xảy ra khi lấy thông tin người dùng.');
          router.push('/login');
        });
    } else {
      removeAuthToken();
      toast.error('Đăng nhập thất bại.');
      router.push('/login');
    }
  }, [searchParams, router, setLoginState]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
        <p className="text-sm text-slate-600">Đang xử lý đăng nhập...</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
        </div>
      }
    >
      <AuthCallbackHandler />
    </Suspense>
  );
}
