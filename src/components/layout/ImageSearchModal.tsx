import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Upload, X, Sparkles, CheckCircle2, AlertCircle, ArrowRight, RefreshCw, SearchX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  classifyAiRequestError,
  FOOD_IMAGE_ACCEPT,
  parseImageSearchResponse,
  validateFoodImageFile,
  type AiRequestError,
  type RecognizedFood,
} from '@/lib/api/aiIntegration';
import { restaurantApi } from '@/lib/api/restaurant.api';

interface ImageSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ImageSearchModal({ isOpen, onClose }: ImageSearchModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<RecognizedFood | null>(null);
  // Không nhận diện được món (201 với detectedFood null): trạng thái rỗng, không phải lỗi.
  const [unrecognizedMessage, setUnrecognizedMessage] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<AiRequestError | null>(null);

  const resetOutcome = () => {
    setResult(null);
    setUnrecognizedMessage(null);
    setRequestError(null);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const sampleImages = [
    { name: 'Phở Bò', url: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=400&q=80' },
    { name: 'Cơm Tấm', url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=80' },
    { name: 'Bún Bò Huế', url: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=400&q=80' },
    { name: 'Bánh Mì', url: 'https://images.unsplash.com/photo-1626844131082-256783844137?auto=format&fit=crop&w=400&q=80' },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      e.target.value = '';
      resetOutcome();
      const invalidReason = validateFoodImageFile(file);
      if (invalidReason) {
        setSelectedImage(null);
        setPreviewUrl(null);
        toast.error(invalidReason);
        return;
      }
      setSelectedImage(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSelectSample = async (sample: typeof sampleImages[0]) => {
    setPreviewUrl(sample.url);
    resetOutcome();
    try {
      const response = await fetch(sample.url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const file = new File([blob], `${sample.name.toLowerCase().replace(/\s+/g, '-')}.jpg`, {
        type: blob.type || 'image/jpeg',
      });
      setSelectedImage(file);
    } catch {
      setSelectedImage(null);
      toast.error('Không thể tải tệp ảnh mẫu từ nguồn ngoài. Vui lòng tải ảnh trực tiếp từ thiết bị.');
    }
  };

  const handleAnalyze = async () => {
    if (!selectedImage && !previewUrl) return;
    if (!selectedImage) {
      return;
    }

    setIsAnalyzing(true);
    resetOutcome();
    try {
      const parsed = parseImageSearchResponse(await restaurantApi.searchByImage(selectedImage));
      if (parsed.kind === 'recognized') {
        setResult(parsed);
        if (parsed.isConfident) {
          toast.success(`AI nhận diện: ${parsed.foodName}`);
        }
      } else {
        setUnrecognizedMessage(parsed.message);
      }
    } catch (error) {
      // 400/413: ảnh không hợp lệ; 503/mạng: dịch vụ lỗi, cho phép thử lại.
      setRequestError(classifyAiRequestError(error));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSearchPredicted = () => {
    if (result?.foodName) {
      onClose();
      router.push(`/explore?search=${encodeURIComponent(result.foodName)}`);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-auto w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-400">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">Tìm bằng hình ảnh AI</h3>
              <p className="text-xs text-slate-500">Nhận diện món ăn chuẩn xác bằng YOLOv11</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Upload Drop Zone / Preview */}
        <div className="mt-5">
          {previewUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <img src={previewUrl} alt="Preview" className="h-48 w-full object-cover" />
              <button
                onClick={() => {
                  setSelectedImage(null);
                  setPreviewUrl(null);
                  resetOutcome();
                }}
                className="absolute right-3 top-3 rounded-full bg-slate-900/70 p-1.5 text-white backdrop-blur-md hover:bg-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="flex h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition-colors hover:border-primary-500 hover:bg-primary-50/30 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-primary-500">
              <Upload className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                Nhấp để tải ảnh món ăn lên hoặc kéo thả vào đây
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Định dạng JPG, PNG, WEBP (Tối đa 8MB)</p>
              <input type="file" accept={FOOD_IMAGE_ACCEPT} onChange={handleFileChange} className="hidden" />
            </label>
          )}
        </div>

        {/* Sample Images Selection */}
        {!previewUrl && (
          <div className="mt-4">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Hoặc chọn ảnh mẫu thử nghiệm:</p>
            <div className="grid grid-cols-4 gap-2">
              {sampleImages.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectSample(sample)}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <img src={sample.url} alt={sample.name} className="h-16 w-full object-cover transition-transform group-hover:scale-110" />
                  <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-0.5 text-center text-[10px] font-bold text-white backdrop-blur-xs">
                    {sample.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Recognition Results */}
        {result && (
          <div
            className={`mt-4 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
              result.isConfident
                ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/40 dark:bg-emerald-950/40'
                : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/40'
            }`}
          >
            <div className="flex items-center gap-3">
              {result.isConfident ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    result.isConfident ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {result.isConfident ? 'AI Dự đoán món ăn' : 'AI chưa chắc chắn'}
                </span>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">{result.foodName}</h4>
                {result.confidence !== null && (
                  <p className="text-[11px] text-slate-500">Độ tin cậy: {Math.round(result.confidence * 100)}%</p>
                )}
                {!result.isConfident && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Kết quả có thể chưa chính xác, hãy thử ảnh rõ hơn nếu cần.
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={handleSearchPredicted}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 shadow-md shadow-emerald-600/20"
            >
              <span>Tìm quán ngay</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Không nhận diện được món ăn */}
        {unrecognizedMessage && (
          <div
            className="mt-4 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            role="status"
          >
            <SearchX className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{unrecognizedMessage}</h4>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Hãy chụp gần hơn, đủ sáng và chỉ có một món trong khung hình, rồi chọn ảnh khác.
              </p>
            </div>
          </div>
        )}

        {/* Lỗi request: 400/413 do ảnh, 503/mạng do dịch vụ */}
        {requestError && (
          <div
            className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/40 dark:bg-rose-950/40"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {requestError.retryable ? 'Không thể phân tích ảnh lúc này' : 'Ảnh không hợp lệ'}
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{requestError.message}</p>
            </div>
          </div>
        )}

        {/* Action Button */}
        {previewUrl && !result && !unrecognizedMessage && !(requestError && !requestError.retryable) && (
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 py-3 text-xs font-bold text-white shadow-lg shadow-orange-500/25 transition-all hover:opacity-95 disabled:opacity-50"
          >
            {requestError && !isAnalyzing ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <Sparkles className={`h-4 w-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
            )}
            <span>
              {isAnalyzing ? 'AI đang phân tích ảnh...' : requestError ? 'Thử lại' : 'Phân tích món ăn bằng AI'}
            </span>
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
