'use client';

import React from 'react';
import Link from 'next/link';
import { useGetItineraries } from '@/hooks/queries/useItinerary';
import { ItineraryCard } from './ItineraryCard';
import { Loader2, AlertCircle, Route } from 'lucide-react';
import { Button } from '@/components/ui';
import { extractApiErrorMessage } from '@/lib/api/config';

export function ItineraryList() {
  const { data: response, isLoading, isError, error, refetch } = useGetItineraries();
  const apiItineraries = (response as any)?.data || response;

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50/70 p-8 text-center dark:border-rose-900/40 dark:bg-rose-950/30">
        <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-500" />
        <p className="font-semibold text-rose-700 dark:text-rose-300">
          {extractApiErrorMessage(error, 'Không thể tải danh sách lộ trình từ máy chủ.')}
        </p>
        <Button onClick={() => refetch()} variant="outline" className="mt-4">
          Thử lại
        </Button>
      </div>
    );
  }

  const items = Array.isArray(apiItineraries) ? apiItineraries : [];

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <Route className="mx-auto mb-3 h-9 w-9 text-slate-400" />
        <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
          Bạn chưa có lộ trình nào
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Hãy tạo lộ trình ăn uống đầu tiên bằng AI Planner để lưu và xem lại tại đây.
        </p>
        <Link href="/ai-planner" className="mt-5 inline-block">
          <Button>Tạo lộ trình AI ngay</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
        Lộ trình của bạn ({items.length})
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((itinerary: any) => (
          <ItineraryCard key={itinerary._id || itinerary.id} itinerary={itinerary} />
        ))}
      </div>
    </div>
  );
}
