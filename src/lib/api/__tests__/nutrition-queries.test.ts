import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MutationObserver, QueryClient } from '@tanstack/react-query';

import { dishListResponseSchema } from '../../validation/schemas/nutrition.schema';
import {
  buildNutritionError,
  NutritionApiError,
  type NutritionErrorKind,
} from '../nutritionErrors';
import {
  nutritionDishListQuery,
  nutritionDishQuery,
  nutritionIngredientQuery,
  nutritionPortionMutation,
  nutritionQueryKeys,
  shouldRetryNutritionRequest,
} from '../nutritionQueries';
import { DISH_LIST } from './fixtures/nutritionPayloads';

import type { NutritionApi } from '../nutrition.api';

/**
 * Cấu hình React Query của các hook Nutrition, chạy với QueryClient thật và cùng mặc định
 * của app (`QueryProvider`: queries retry 2, mutations retry 1) để chứng minh hook đè đúng.
 */

function appQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: 2, staleTime: 5 * 60 * 1000 }, mutations: { retry: 1 } },
  });
}

function failure(kind: NutritionErrorKind) {
  return new NutritionApiError(buildNutritionError(kind, 'dish_list'));
}

/** API giả đếm số lần gọi; mặc định mọi hàm đều lỗi `kind`. */
function countingApi(kind: NutritionErrorKind | null) {
  const calls = { listDishes: 0, getDish: 0, getIngredient: 0, calculatePortion: 0 };
  const fail = () => Promise.reject(failure(kind ?? 'unknown'));
  const api: NutritionApi = {
    listDishes: () => {
      calls.listDishes += 1;
      return kind ? fail() : Promise.resolve(dishListResponseSchema.parse(DISH_LIST));
    },
    getDish: () => {
      calls.getDish += 1;
      return fail();
    },
    getIngredient: () => {
      calls.getIngredient += 1;
      return fail();
    },
    calculatePortion: () => {
      calls.calculatePortion += 1;
      return fail();
    },
  };
  return { api, calls };
}

describe('shouldRetryNutritionRequest', () => {
  it('chỉ thử lại 1 lần cho mạng, timeout, 5xx', () => {
    for (const kind of ['network', 'timeout', 'service_unavailable', 'server_error'] as const) {
      assert.equal(shouldRetryNutritionRequest(0, failure(kind)), true, kind);
      assert.equal(shouldRetryNutritionRequest(1, failure(kind)), false, kind);
    }
  });

  it('không bao giờ tự thử lại 429, 4xx, not_found, dữ liệu sai, lỗi lạ', () => {
    for (const kind of [
      'rate_limited',
      'not_found',
      'api_unavailable',
      'unauthorized',
      'forbidden',
      'invalid_input',
      'invalid_response',
      'unknown',
    ] as const) {
      assert.equal(shouldRetryNutritionRequest(0, failure(kind)), false, kind);
    }
    assert.equal(shouldRetryNutritionRequest(0, new Error('boom')), false);
  });
});

describe('query options với QueryClient thật', () => {
  it('503: gọi tổng cộng 2 lần (1 lần thử lại), không theo retry 2 của app', async () => {
    const { api, calls } = countingApi('service_unavailable');
    const client = appQueryClient();
    await assert.rejects(client.fetchQuery({ ...nutritionDishListQuery(api), retryDelay: 0 }));
    assert.equal(calls.listDishes, 2);
  });

  it('429 và 404: chỉ gọi 1 lần', async () => {
    for (const kind of ['rate_limited', 'not_found'] as const) {
      const { api, calls } = countingApi(kind);
      const client = appQueryClient();
      await assert.rejects(client.fetchQuery({ ...nutritionDishListQuery(api), retryDelay: 0 }));
      assert.equal(calls.listDishes, 1, kind);
    }
  });

  it('dữ liệu được cache: gọi lại trong 5 phút không gửi request mới', async () => {
    const { api, calls } = countingApi(null);
    const client = appQueryClient();
    const first = await client.fetchQuery(nutritionDishListQuery(api));
    const second = await client.fetchQuery(nutritionDishListQuery(api));
    assert.equal(first.dishes.length, 5);
    assert.equal(second, first);
    assert.equal(calls.listDishes, 1);
    assert.equal(nutritionDishListQuery(api).staleTime, 5 * 60 * 1000);
    assert.equal(nutritionDishListQuery(api).refetchOnWindowFocus, false);
  });

  it('key tách riêng chi tiết chính thức và tham chiếu; tắt khi chưa chọn', () => {
    const { api } = countingApi(null);
    assert.deepEqual(
      nutritionDishQuery(api, 'pho_bo', false).queryKey,
      nutritionQueryKeys.dish('pho_bo', false),
    );
    assert.notDeepEqual(
      nutritionDishQuery(api, 'pho_bo', false).queryKey,
      nutritionDishQuery(api, 'pho_bo', true).queryKey,
    );
    assert.equal(nutritionDishQuery(api, null, false).enabled, false);
    assert.equal(nutritionDishQuery(api, 'pho_bo', true, false).enabled, false);
    assert.equal(nutritionDishQuery(api, 'pho_bo', true).enabled, true);
    assert.equal(nutritionIngredientQuery(api, null).enabled, false);
    assert.equal(nutritionIngredientQuery(api, 'onion_raw').enabled, true);
  });

  it('mutation khẩu phần: lỗi 503 không tự gửi lại (đè retry 1 của app)', async () => {
    const { api, calls } = countingApi('service_unavailable');
    const client = appQueryClient();
    const observer = new MutationObserver(client, nutritionPortionMutation(api));
    await assert.rejects(
      observer.mutate({ dishKey: 'pho_bo', request: { unit: 'grams', amount: 350 } }),
    );
    assert.equal(calls.calculatePortion, 1);
  });

  it('mutation chuyển nguyên dishKey và khẩu phần cho API', async () => {
    let received: unknown[] = [];
    const api = {
      ...countingApi(null).api,
      calculatePortion: (...args: unknown[]) => {
        received = args;
        return Promise.reject(failure('unknown'));
      },
    } as NutritionApi;
    const observer = new MutationObserver(appQueryClient(), nutritionPortionMutation(api));
    await assert.rejects(
      observer.mutate({ dishKey: 'goi_cuon', request: { unit: 'size', size: 'M' } }),
    );
    assert.deepEqual(received, ['goi_cuon', { unit: 'size', size: 'M' }]);
  });
});
