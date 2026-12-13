'use client';

import { useState, useRef } from 'react';

import Link from 'next/link';

import { motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  Sparkles,
  Upload,
  Flame,
  Scale,
  ShieldCheck,
  ArrowRight,
  Loader2,
  RefreshCw,
  SearchX,
} from 'lucide-react';

import { NutritionLookupSection } from '@/components/features/nutrition/NutritionLookupSection';
import { RestaurantCard } from '@/components/features/restaurant/RestaurantCard';
import { Button, Card } from '@/components/ui';

import {
  classifyAiRequestError,
  FOOD_IMAGE_ACCEPT,
  parseImageSearchResponse,
  validateFoodImageFile,
  type AiRequestError,
  type RecognizedFood,
} from '@/lib/api/aiIntegration';
import { restaurantApi } from '@/lib/api/restaurant.api';

/**
 * Trạng thái phân tích. Chỉ hiển thị dữ liệu Backend trả về:
 * lỗi hoặc không nhận diện được thì không có món/dinh dưỡng nào được hiển thị.
 */
type AnalysisState =
  | { status: 'idle' }
  | { status: 'analyzing' }
  | { status: 'recognized'; result: RecognizedFood }
  | { status: 'unrecognized'; message: string }
  | { status: 'error'; error: AiRequestError };

export default function AiNutriPage() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: 'idle' });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);

  const analyzeFile = async (file: File) => {
    setAnalysis({ status: 'analyzing' });
    try {
      const parsed = parseImageSearchResponse(await restaurantApi.searchByImage(file));
      setAnalysis(
        parsed.kind === 'recognized'
          ? { status: 'recognized', result: parsed }
          : { status: 'unrecognized', message: parsed.message },
      );
    } catch (err) {
      setAnalysis({ status: 'error', error: classifyAiRequestError(err) });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const invalidReason = validateFoodImageFile(file);
    if (invalidReason) {
      lastFileRef.current = null;
      setAnalysis({
        status: 'error',
        error: { kind: 'invalid_input', status: null, message: invalidReason, retryable: false },
      });
      return;
    }

    lastFileRef.current = file;
    setSelectedImage(URL.createObjectURL(file));
    await analyzeFile(file);
  };

  const handleRetry = () => {
    if (lastFileRef.current) {
      void analyzeFile(lastFileRef.current);
    }
  };

  const isAnalyzing = analysis.status === 'analyzing';
  const recognized = analysis.status === 'recognized' ? analysis.result : null;
  const nutrition = recognized?.nutrition ?? null;
  const restaurants = recognized?.restaurants ?? [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 via-white to-orange-50/30 pb-24 pt-28 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="container-app mx-auto max-w-5xl px-4">
        {/* Page Title */}
        <div className="mb-10 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-100/80 px-4 py-1.5 text-xs font-semibold text-amber-800 backdrop-blur-md dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-300">
            <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400 animate-pulse" />
            GastroWise AI NutriEngine 2.0
          </div>
          <h1 className="font-heading text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
            AI Smart Food Camera & NutriAnalyzer
          </h1>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Chụp hoặc tải ảnh đĩa thức ăn của bạn. AI sẽ tự động nhận diện tên món, phân tích hàm lượng Calo & Dinh dưỡng, đồng thời gợi ý các quán ăn ngon nhất phục vụ món này!
          </p>
        </div>

        {/* Upload & Scanner Zone */}
        <div className="mb-12 grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
          {/* Left Column: Upload Dropzone */}
          <div className="md:col-span-5">
            <Card className="overflow-hidden p-6 border-slate-200/80 shadow-lg dark:border-slate-800">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept={FOOD_IMAGE_ACCEPT}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="relative flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-amber-300/80 bg-amber-50/30 p-6 transition-all hover:border-amber-500 hover:bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20"
              >
                {selectedImage ? (
                  <div className="relative h-64 w-full overflow-hidden rounded-xl">
                    <img src={selectedImage} alt="Food dish" className="h-full w-full object-cover" />
                    {isAnalyzing && (
                      <motion.div
                        initial={{ top: '0%' }}
                        animate={{ top: ['0%', '90%', '0%'] }}
                        transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
                        className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_15px_#f59e0b]"
                      />
                    )}
                  </div>
                ) : (
                  <div className="text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/30">
                      <Camera className="h-8 w-8" />
                    </div>
                    <h4 className="font-heading font-bold text-slate-900 dark:text-white">
                      Tải lên ảnh đĩa ăn
                    </h4>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Kéo thả hoặc nhấn vào đây để chọn ảnh từ máy
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-3">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 font-semibold text-white hover:from-amber-600 hover:to-orange-600"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {selectedImage ? 'Chọn ảnh khác' : 'Chọn ảnh thực tế'}
                </Button>
              </div>
            </Card>
          </div>

          {/* Right Column: Analysis Results */}
          <div className="md:col-span-7">
            {isAnalyzing ? (
              <Card className="flex flex-col items-center justify-center p-12 text-center min-h-[360px]">
                <Loader2 className="h-10 w-10 animate-spin text-amber-500 mb-4" />
                <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  AI đang quét thị giác & phân tích dinh dưỡng...
                </h3>
                <p className="text-xs text-slate-500 mt-1">Đang trích xuất đặc trưng hình ảnh & tính toán lượng Calo</p>
              </Card>
            ) : analysis.status === 'error' ? (
              <Card
                className="flex flex-col items-center justify-center p-12 text-center min-h-[360px] border-rose-200 dark:border-rose-900/40"
                role="alert"
              >
                <AlertCircle className="h-12 w-12 text-rose-500 mb-3" />
                <h3 className="font-heading font-bold text-slate-800 dark:text-slate-200">
                  {analysis.error.retryable ? 'Không thể phân tích ảnh lúc này' : 'Ảnh không hợp lệ'}
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">{analysis.error.message}</p>
                {analysis.error.retryable && lastFileRef.current ? (
                  <Button
                    onClick={handleRetry}
                    className="mt-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 font-semibold text-white hover:from-amber-600 hover:to-orange-600"
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Thử lại
                  </Button>
                ) : (
                  <p className="mt-4 text-xs font-medium text-slate-600 dark:text-slate-400">
                    Vui lòng chọn ảnh khác (JPG, PNG, WEBP, tối đa 8MB).
                  </p>
                )}
              </Card>
            ) : analysis.status === 'unrecognized' ? (
              <Card className="flex flex-col items-center justify-center p-12 text-center min-h-[360px] border-dashed" role="status">
                <SearchX className="h-12 w-12 text-slate-400 mb-3" />
                <h3 className="font-heading font-bold text-slate-700 dark:text-slate-300">{analysis.message}</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Hãy chụp gần hơn, đủ sáng và chỉ có một món trong khung hình, rồi chọn ảnh khác.
                </p>
              </Card>
            ) : recognized ? (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                <Card className="p-6 border-amber-200/80 bg-white/80 backdrop-blur-md shadow-xl dark:border-amber-900/40 dark:bg-slate-900">
                  {/* Dish Title & English Translation for International Tourists */}
                  <div className="mb-6 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                    <div>
                      <span
                        className={`text-xs font-semibold uppercase tracking-wider ${
                          recognized.isConfident ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {recognized.isConfident ? 'AI Nhận Diện Thành Công' : 'AI chưa chắc chắn về món này'}
                      </span>
                      <h2 className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white">
                        {recognized.foodName}
                      </h2>
                      {recognized.confidence !== null && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          Độ tin cậy: {Math.round(recognized.confidence * 100)}%
                        </p>
                      )}
                      {recognized.englishName && (
                        <p className="text-xs font-medium text-slate-500 italic mt-0.5">
                          🌎 English name: <strong className="text-slate-700 dark:text-slate-300">{recognized.englishName}</strong>
                        </p>
                      )}
                    </div>
                    {nutrition && (
                      <div className="flex shrink-0 items-center gap-1.5 self-start rounded-2xl bg-amber-500/10 px-4 py-2 font-extrabold text-amber-600 sm:self-auto dark:text-amber-400">
                        <Flame className="h-5 w-5 fill-amber-500 text-amber-500" />
                        <span>{nutrition.calories} kcal</span>
                      </div>
                    )}
                  </div>

                  {/* Tourist Guide Explanation */}
                  {recognized.touristGuide && (
                    <div className="mb-5 rounded-2xl border border-sky-100 bg-sky-50/60 p-3.5 text-xs text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/40 dark:text-sky-200 leading-relaxed">
                      💡 <strong className="text-sky-700 dark:text-sky-300">Tourist Culinary Guide:</strong> {recognized.touristGuide}
                    </div>
                  )}

                  {/* Similar Dishes Section */}
                  {recognized.similarDishes.length > 0 && (
                    <div className="mb-6 rounded-2xl bg-amber-50/50 p-4 border border-amber-200/60 dark:bg-slate-800/40 dark:border-slate-700">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-2 block">
                        🍜 Gợi ý món ăn tương đồng (Similar Dishes You Might Like):
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {recognized.similarDishes.map((dish, idx) => (
                          <Link
                            key={idx}
                            href={`/?search=${encodeURIComponent(dish)}`}
                            className="group flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm transition-all hover:bg-amber-500 hover:text-white dark:bg-slate-800 dark:text-slate-200"
                          >
                            <span>{dish}</span>
                            <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {nutrition ? (
                    <>
                      {/* Macros Breakdown Grid (số liệu từ AI NutritionInfo) */}
                      <div className="mb-4 grid grid-cols-3 gap-3 text-center">
                        <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                          <span className="text-xs font-semibold text-slate-500">Đạm (Protein)</span>
                          <p className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">{nutrition.proteinG}g</p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                          <span className="text-xs font-semibold text-slate-500">Tinh bột (Carbs)</span>
                          <p className="mt-1 text-base font-bold text-amber-600 dark:text-amber-400">{nutrition.carbsG}g</p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                          <span className="text-xs font-semibold text-slate-500">Chất béo (Fat)</span>
                          <p className="mt-1 text-base font-bold text-rose-500">{nutrition.fatG}g</p>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50 p-4 dark:border-amber-900/40 dark:from-amber-950/40 dark:to-slate-900">
                        <div className="mb-1 flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300 text-xs">
                          <ShieldCheck className="h-4 w-4 text-amber-600" />
                          GIÁ TRỊ DINH DƯỠNG ƯỚC TÍNH
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed dark:text-slate-300">
                          {nutrition.servingDesc
                            ? `Tính cho ${nutrition.servingDesc}. Số liệu tham khảo, có thể khác tùy khẩu phần thực tế.`
                            : 'Số liệu tham khảo cho một khẩu phần tiêu chuẩn, có thể khác tùy khẩu phần thực tế.'}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                      Chưa có dữ liệu dinh dưỡng cho món này.
                    </div>
                  )}
                </Card>
              </motion.div>
            ) : (
              <Card className="flex flex-col items-center justify-center p-12 text-center min-h-[360px] border-dashed">
                <Scale className="h-12 w-12 text-slate-300 mb-3" />
                <h3 className="font-heading font-bold text-slate-700 dark:text-slate-300">
                  Chưa chọn ảnh phân tích
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Vui lòng chọn hoặc chụp ảnh đĩa thức ăn ở bảng bên trái để AI tiến hành quét thị giác và phân tích dinh dưỡng.
                </p>
              </Card>
            )}
          </div>
        </div>

        {/* Serving Restaurants Section */}
        {recognized && restaurants.length > 0 && (
          <div className="mt-12">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="font-heading text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  Top Quán Ăn Nổi Bật Bán &ldquo;{recognized?.foodName}&rdquo;
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-800">
                    {restaurants.length} quán ngon
                  </span>
                </h3>
                <p className="text-xs text-slate-500">Được sắp xếp theo điểm đánh giá tốt nhất từ cộng đồng</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {(restaurants as any[]).map((res: any) => (
                <RestaurantCard key={res._id || res.id} restaurant={res} />
              ))}
            </div>
          </div>
        )}

        {/* AI Nutrition (nghiệp vụ B): tra cứu dinh dưỡng theo món, độc lập với luồng ảnh ở trên */}
        <NutritionLookupSection />
      </div>
    </div>
  );
}
