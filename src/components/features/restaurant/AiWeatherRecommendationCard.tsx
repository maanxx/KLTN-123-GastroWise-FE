'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  Thermometer,
} from 'lucide-react';

import { Skeleton } from '@/components/ui';

import {
  classifyAiRequestError,
  getRestaurantDisplayName,
  parseWeatherRecommendation,
  type AiRequestError,
  type WeatherRecommendation,
} from '@/lib/api/aiIntegration';
import api from '@/lib/api/axios';
import { getRestaurantUrl } from '@/lib/utils/slug';

type Coords = { lat: number; lon: number } | null;

type WeatherState =
  | { status: 'loading' }
  | { status: 'success'; data: WeatherRecommendation }
  | { status: 'error'; error: AiRequestError };

const INVALID_RESPONSE_ERROR: AiRequestError = {
  kind: 'unavailable',
  status: null,
  message: 'Dịch vụ thời tiết trả về dữ liệu không hợp lệ, vui lòng thử lại sau',
  retryable: true,
};

function getWeatherIcon(weatherType: string | null) {
  if (weatherType === 'rainy') return CloudRain;
  if (weatherType === 'hot') return Sun;
  return Thermometer;
}

export function AiWeatherRecommendationCard() {
  const [state, setState] = useState<WeatherState>({ status: 'loading' });
  const coordsRef = useRef<Coords>(null);

  const fetchWeatherRecommendation = useCallback(async (coords: Coords) => {
    setState({ status: 'loading' });
    try {
      const query = coords ? `?lat=${coords.lat}&lon=${coords.lon}` : '';
      const response = await api.get(`/restaurants/weather-recommend${query}`);
      const parsed = parseWeatherRecommendation(response.data);
      // Không có dữ liệu thời tiết hợp lệ thì báo lỗi, không tự điền nhiệt độ.
      setState(
        parsed
          ? { status: 'success', data: parsed }
          : { status: 'error', error: INVALID_RESPONSE_ERROR },
      );
    } catch (err) {
      setState({ status: 'error', error: classifyAiRequestError(err) });
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          coordsRef.current = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          fetchWeatherRecommendation(coordsRef.current);
        },
        () => {
          coordsRef.current = null;
          fetchWeatherRecommendation(null);
        },
        { timeout: 5000 },
      );
    } else {
      fetchWeatherRecommendation(null);
    }
  }, [fetchWeatherRecommendation]);

  const handleRetry = () => {
    fetchWeatherRecommendation(coordsRef.current);
  };

  const isHot = state.status === 'success' && state.data.weather.weatherType === 'hot';
  const locationLabel = coordsRef.current
    ? 'Phân tích khí hậu theo vị trí GPS của bạn'
    : 'Chưa có quyền vị trí: dùng vị trí mặc định của hệ thống';

  return (
    <div
      className={`animate-in fade-in slide-in-from-bottom-3 relative mb-10 overflow-hidden rounded-3xl border p-6 shadow-lg backdrop-blur-md transition-all duration-500 ${
        isHot
          ? 'border-amber-200/60 bg-gradient-to-br from-amber-50/70 via-orange-50/30 to-emerald-50/20 dark:border-amber-900/30 dark:from-amber-950/30 dark:via-slate-900'
          : 'border-emerald-200/60 bg-gradient-to-br from-slate-50/90 via-emerald-50/40 to-teal-50/30 dark:border-emerald-900/30 dark:from-emerald-950/30 dark:via-slate-900'
      }`}
      aria-busy={state.status === 'loading'}
    >
      {/* Glow Effect */}
      <div className="absolute -left-10 -top-10 h-36 w-36 rounded-full bg-emerald-400/10 blur-3xl dark:bg-emerald-500/10" />

      {/* Header Bar */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-amber-600 text-white shadow-md shadow-emerald-600/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="flex flex-wrap items-center gap-2 font-heading text-base font-extrabold text-slate-800 dark:text-slate-100 sm:text-lg lg:text-xl">
              Gợi Ý Quán Ăn Theo Thời Tiết & GPS Realtime
              <span className="rounded-full bg-emerald-100/90 px-3 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                Weather AI
              </span>
            </h3>
            <p className="mt-1.5 flex items-center gap-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 sm:text-base">
              <MapPin className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 sm:h-5 sm:w-5" />
              <span>{locationLabel}</span>
            </p>
          </div>
        </div>
      </div>

      {state.status === 'loading' && (
        <div
          className="grid grid-cols-1 items-center gap-6 md:grid-cols-12"
          role="status"
          aria-live="polite"
        >
          <span className="sr-only">Đang tải thời tiết và gợi ý quán ăn...</span>
          <div className="flex items-center gap-4 rounded-2xl border border-emerald-200/60 bg-white/80 p-4 dark:border-emerald-900/40 dark:bg-slate-950/60 md:col-span-5">
            <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-40" />
            </div>
          </div>
          <div className="space-y-3 md:col-span-7">
            <Skeleton className="h-14 w-full rounded-2xl" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-7 w-20" />
            </div>
          </div>
        </div>
      )}

      {state.status === 'error' && (
        <div
          className="flex flex-col items-start gap-4 rounded-2xl border border-amber-200/80 bg-white/80 p-4 dark:border-amber-900/40 dark:bg-slate-950/60 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h4 className="font-heading text-sm font-extrabold text-slate-900 dark:text-white">
                Chưa lấy được thời tiết hiện tại
              </h4>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {state.error.message}
              </p>
            </div>
          </div>
          {state.error.retryable && (
            <button
              type="button"
              onClick={handleRetry}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          )}
        </div>
      )}

      {state.status === 'success' && <WeatherContent data={state.data} />}
    </div>
  );
}

function WeatherContent({ data }: { data: WeatherRecommendation }) {
  const { weather } = data;
  const WeatherIcon = getWeatherIcon(weather.weatherType);
  const temperature = Math.round(weather.temperature);
  const title =
    weather.bannerTitle ??
    (weather.conditionText ? `${weather.conditionText}, ${temperature}°C` : `${temperature}°C`);
  const restaurants = data.restaurants
    .map((r) => ({ restaurant: r, name: getRestaurantDisplayName(r) }))
    .filter((item): item is { restaurant: unknown; name: string } => item.name !== null)
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
      {/* Left: Weather Status Card */}
      <div className="flex items-center gap-4 rounded-2xl border border-emerald-200/60 bg-white/80 p-4 shadow-sm backdrop-blur-md dark:border-emerald-900/40 dark:bg-slate-950/60 md:col-span-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
          <WeatherIcon className="h-8 w-8 animate-pulse" />
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <Thermometer className="h-4 w-4" />
            {temperature}°C
          </div>
          <h4 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white">
            {title}
          </h4>
          {weather.conditionText && weather.bannerTitle && (
            <span className="text-[11px] text-slate-500">{weather.conditionText}</span>
          )}
        </div>
      </div>

      {/* Right: AI Advice & Recommended Restaurants */}
      <div className="md:col-span-7">
        {weather.bannerDesc && (
          <p className="mb-3.5 rounded-2xl border border-emerald-100 bg-white/70 p-3.5 text-xs font-medium leading-relaxed text-slate-700 shadow-sm dark:border-emerald-900/30 dark:bg-slate-800/60 dark:text-slate-300">
            💡 <strong className="text-emerald-800 dark:text-emerald-300">Lời khuyên AI:</strong>{' '}
            {weather.bannerDesc}
          </p>
        )}

        {restaurants.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold text-slate-500">Quán phù hợp:</span>
            {restaurants.map(({ restaurant, name }, idx) => (
              <Link
                key={`${name}-${idx}`}
                href={getRestaurantUrl(restaurant as Parameters<typeof getRestaurantUrl>[0])}
                className="group flex items-center gap-1 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-sm transition-all hover:bg-emerald-600 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-600"
              >
                <span>{name}</span>
                <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chưa có quán phù hợp với thời tiết hiện tại.
          </p>
        )}
      </div>
    </div>
  );
}
