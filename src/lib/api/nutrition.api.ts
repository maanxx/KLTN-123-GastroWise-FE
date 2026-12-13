import axios, { type AxiosInstance, type AxiosResponse } from 'axios';

import { getClientGatewayBaseUrl } from '@/lib/api/config';
import {
  buildNutritionError,
  classifyNutritionError,
  NutritionApiError,
  type NutritionRequestContext,
} from '@/lib/api/nutritionErrors';
import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';
import {
  dishListResponseSchema,
  dishResponseSchema,
  ingredientResponseSchema,
  portionRequestSchema,
  portionResponseSchema,
  type NutritionDishListResponse,
  type NutritionDishResponse,
  type NutritionIngredientResponse,
  type NutritionPortionRequest,
  type NutritionPortionResponse,
} from '@/lib/validation/schemas/nutrition.schema';

import type { ZodType, ZodTypeDef } from 'zod';

/**
 * API layer cho Core `/api/v1/nutrition/*` (N3a). Guest dùng được, không cần JWT.
 *
 * Dùng axios instance RIÊNG thay vì `axiosClient`/`axios.ts` của app vì:
 * - không gắn `Authorization` (route nutrition không cần đăng nhập);
 * - không có interceptor tự chuyển về `/login` khi 401;
 * - giữ nguyên lỗi axios (có status) để phân loại đúng;
 * - timeout 35 giây chỉ cho nutrition (Q173).
 *
 * Mọi response 200 đều được kiểm bằng schema zod trước khi tới UI.
 */

export interface NutritionRequestOptions {
  signal?: AbortSignal;
}

export interface NutritionApi {
  listDishes(options?: NutritionRequestOptions): Promise<NutritionDishListResponse>;
  getDish(
    dishKey: string,
    includeReferenceValues: boolean,
    options?: NutritionRequestOptions,
  ): Promise<NutritionDishResponse>;
  getIngredient(
    ingredientId: string,
    options?: NutritionRequestOptions,
  ): Promise<NutritionIngredientResponse>;
  calculatePortion(
    dishKey: string,
    request: NutritionPortionRequest,
  ): Promise<NutritionPortionResponse>;
}

export interface NutritionHttpOptions {
  baseURL?: string;
  timeoutMs?: number;
}

export function createNutritionHttpClient(options: NutritionHttpOptions = {}): AxiosInstance {
  return axios.create({
    baseURL: options.baseURL ?? getClientGatewayBaseUrl(),
    timeout: options.timeoutMs ?? NUTRITION_CONFIG.REQUEST_TIMEOUT_MS,
    headers: { Accept: 'application/json' },
    withCredentials: false,
  });
}

export const NUTRITION_PATHS = {
  dishes: '/nutrition/dishes',
  dish: (dishKey: string) => `/nutrition/dishes/${encodeURIComponent(dishKey)}`,
  portion: (dishKey: string) => `/nutrition/dishes/${encodeURIComponent(dishKey)}/portion`,
  ingredient: (ingredientId: string) =>
    `/nutrition/ingredients/${encodeURIComponent(ingredientId)}`,
} as const;

function isValidKey(value: string): boolean {
  return NUTRITION_CONFIG.KEY_PATTERN.test(value);
}

/**
 * Gọi request, chuẩn hoá lỗi, rồi kiểm response bằng schema.
 * `matchesRequest`: response phải đúng là của request đã gửi (đúng món, đúng khẩu phần).
 */
async function send<T>(
  context: NutritionRequestContext,
  schema: ZodType<T, ZodTypeDef, unknown>,
  run: () => Promise<AxiosResponse<unknown>>,
  matchesRequest?: (data: T) => boolean,
): Promise<T> {
  let response: AxiosResponse<unknown>;
  try {
    response = await run();
  } catch (error) {
    throw new NutritionApiError(classifyNutritionError(error, context));
  }
  const parsed = schema.safeParse(response.data);
  if (!parsed.success || (matchesRequest && !matchesRequest(parsed.data))) {
    throw new NutritionApiError(
      buildNutritionError('invalid_response', context, { status: response.status }),
    );
  }
  return parsed.data;
}

/** Body gửi Core: object mới chỉ gồm các trường hợp lệ của từng dạng khẩu phần. */
function portionBody(request: NutritionPortionRequest): Record<string, unknown> {
  if (request.unit === 'size') return { unit: 'size', size: request.size };
  return { unit: request.unit, amount: request.amount };
}

function portionEchoMatches(request: NutritionPortionRequest, data: NutritionPortionResponse) {
  const portion = data.portion;
  if (portion.unit !== request.unit) return false;
  if (request.unit === 'size') return portion.size === request.size;
  return portion.amount === request.amount;
}

export function createNutritionApi(
  http: AxiosInstance = createNutritionHttpClient(),
): NutritionApi {
  return {
    listDishes(options = {}) {
      return send('dish_list', dishListResponseSchema, () =>
        http.get(NUTRITION_PATHS.dishes, { signal: options.signal }),
      );
    },

    async getDish(dishKey, includeReferenceValues, options = {}) {
      if (!isValidKey(dishKey)) {
        throw new NutritionApiError(buildNutritionError('invalid_input', 'dish'));
      }
      // Chỉ gửi `include_reference_values=true` khi người dùng chủ động xem tham chiếu (Q169b).
      const params = includeReferenceValues ? { include_reference_values: 'true' } : undefined;
      return send(
        'dish',
        dishResponseSchema,
        () => http.get(NUTRITION_PATHS.dish(dishKey), { params, signal: options.signal }),
        (data) =>
          data.nutrition.dish_key === dishKey &&
          (includeReferenceValues || !data.reference_values_included),
      );
    },

    async getIngredient(ingredientId, options = {}) {
      if (!isValidKey(ingredientId)) {
        throw new NutritionApiError(buildNutritionError('invalid_input', 'ingredient'));
      }
      return send(
        'ingredient',
        ingredientResponseSchema,
        () => http.get(NUTRITION_PATHS.ingredient(ingredientId), { signal: options.signal }),
        (data) => data.ingredient.ingredient_id === ingredientId,
      );
    },

    async calculatePortion(dishKey, request) {
      // Kiểm trước khi gửi: không bao giờ gửi body sai hoặc có trường thừa (Core trả 400).
      const validRequest = portionRequestSchema.safeParse(request);
      if (!isValidKey(dishKey) || !validRequest.success) {
        throw new NutritionApiError(buildNutritionError('invalid_input', 'portion'));
      }
      const body = portionBody(validRequest.data);
      return send(
        'portion',
        portionResponseSchema,
        () => http.post(NUTRITION_PATHS.portion(dishKey), body),
        (data) => data.dish_key === dishKey && portionEchoMatches(validRequest.data, data),
      );
    },
  };
}

/** Instance dùng trong app (gateway lấy từ biến môi trường như các API khác). */
export const nutritionApi = createNutritionApi();
