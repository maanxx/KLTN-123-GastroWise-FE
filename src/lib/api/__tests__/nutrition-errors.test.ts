import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AppError } from '../../errors/AppError';
import {
  buildNutritionError,
  classifyNutritionError,
  NutritionApiError,
  rateLimitDeadline,
  resolveRetryAfterSeconds,
  type NutritionErrorKind,
} from '../nutritionErrors';

/** Lỗi giống axios: có `response.status`, `response.data`, `response.headers`. */
function httpError(status: number, data: unknown = {}, headers: Record<string, string> = {}) {
  return { isAxiosError: true, response: { status, data, headers } };
}

describe('classifyNutritionError', () => {
  it('404 phân biệt "không tìm thấy món/nguyên liệu" với "API chưa có"', () => {
    const dishNotFound = httpError(404, {
      message: 'Không tìm thấy món ăn trong dữ liệu dinh dưỡng',
      statusCode: 404,
    });
    assert.equal(classifyNutritionError(dishNotFound, 'dish').kind, 'not_found');
    assert.equal(classifyNutritionError(dishNotFound, 'dish').title, 'Không tìm thấy món ăn');
    assert.equal(classifyNutritionError(dishNotFound, 'portion').kind, 'not_found');

    const ingredientNotFound = httpError(404, {
      message: 'Không tìm thấy nguyên liệu trong dữ liệu dinh dưỡng',
    });
    const ingredient = classifyNutritionError(ingredientNotFound, 'ingredient');
    assert.equal(ingredient.kind, 'not_found');
    assert.equal(ingredient.title, 'Không tìm thấy nguyên liệu');

    // Route chưa có trên máy chủ (Core cũ): Nest trả "Cannot GET ...".
    const route = httpError(404, {
      message: 'Cannot GET /api/v1/nutrition/dishes',
      statusCode: 404,
    });
    assert.equal(classifyNutritionError(route, 'dish_list').kind, 'api_unavailable');
    assert.equal(classifyNutritionError(route, 'dish').kind, 'api_unavailable');
    // Thông báo món không áp cho ngữ cảnh nguyên liệu và ngược lại.
    assert.equal(classifyNutritionError(dishNotFound, 'ingredient').kind, 'api_unavailable');
    assert.equal(
      classifyNutritionError(httpError(404, '<html>404</html>'), 'dish').kind,
      'api_unavailable',
    );
  });

  it('ánh xạ mã trạng thái', () => {
    const cases: Array<[number, NutritionErrorKind]> = [
      [400, 'invalid_input'],
      [401, 'unauthorized'],
      [403, 'forbidden'],
      [413, 'invalid_input'],
      [422, 'invalid_input'],
      [429, 'rate_limited'],
      [500, 'server_error'],
      [502, 'service_unavailable'],
      [503, 'service_unavailable'],
      [504, 'service_unavailable'],
      [418, 'unknown'],
    ];
    for (const [status, kind] of cases) {
      const info = classifyNutritionError(httpError(status), 'dish');
      assert.equal(info.kind, kind, String(status));
      assert.equal(info.status, status);
    }
  });

  it('không có response: timeout, mạng, huỷ', () => {
    assert.equal(classifyNutritionError({ code: 'ECONNABORTED' }, 'dish_list').kind, 'timeout');
    assert.equal(classifyNutritionError({ code: 'ETIMEDOUT' }, 'dish_list').kind, 'timeout');
    assert.equal(classifyNutritionError({ code: 'ERR_NETWORK' }, 'dish_list').kind, 'network');
    assert.equal(classifyNutritionError(new Error('boom'), 'dish_list').kind, 'network');
    assert.equal(classifyNutritionError({ code: 'ERR_CANCELED' }, 'dish_list').kind, 'unknown');
    assert.equal(classifyNutritionError(undefined, 'dish_list').kind, 'network');
  });

  it('retryable: chỉ lỗi tạm thời; 4xx dữ liệu và not_found thì không', () => {
    const retryable = (kind: NutritionErrorKind) => buildNutritionError(kind, 'dish').retryable;
    assert.equal(retryable('network'), true);
    assert.equal(retryable('timeout'), true);
    assert.equal(retryable('service_unavailable'), true);
    assert.equal(retryable('server_error'), true);
    assert.equal(retryable('rate_limited'), true);
    assert.equal(retryable('invalid_response'), true);
    assert.equal(retryable('not_found'), false);
    assert.equal(retryable('invalid_input'), false);
    assert.equal(retryable('forbidden'), false);
  });

  it('không lộ message thô của server, URL hay stack trace', () => {
    const leaky = httpError(500, {
      message: 'Error: connect ECONNREFUSED 10.0.0.5:5001 at TCPConnectWrap (internal/net.js:1)',
      stack: 'at secret()',
    });
    const info = classifyNutritionError(leaky, 'dish');
    const shown = `${info.title} ${info.message} ${info.action}`;
    assert.doesNotMatch(shown, /ECONNREFUSED|10\.0\.0\.5|TCPConnectWrap|secret|stack/);
  });

  it('giữ nguyên lỗi đã chuẩn hoá', () => {
    const original = buildNutritionError('rate_limited', 'portion', {
      retryAfterSeconds: 12,
      now: 1000,
    });
    const error = new NutritionApiError(original);
    assert.equal(classifyNutritionError(error, 'dish'), original);
  });
});

describe('NutritionApiError', () => {
  it('là AppError và vẫn nhận đúng lớp con', () => {
    const error = new NutritionApiError(buildNutritionError('network', 'dish_list'));
    assert.ok(error instanceof NutritionApiError);
    assert.ok(error instanceof AppError);
    assert.equal(error.code, 'NUTRITION_NETWORK');
    assert.equal(error.statusCode, 0);
    assert.equal(error.info.kind, 'network');
  });
});

describe('thời gian chờ sau 429', () => {
  it('ưu tiên retryAfterSeconds trong body, rồi header Retry-After, rồi 60 giây', () => {
    assert.equal(resolveRetryAfterSeconds({ data: { retryAfterSeconds: 42 }, headers: {} }), 42);
    assert.equal(resolveRetryAfterSeconds({ data: {}, headers: { 'retry-after': '17' } }), 17);
    assert.equal(resolveRetryAfterSeconds({ data: {}, headers: {} }), 60);
    assert.equal(resolveRetryAfterSeconds({ data: { retryAfterSeconds: 0 }, headers: {} }), 60);
    assert.equal(resolveRetryAfterSeconds({ data: { retryAfterSeconds: 1.2 }, headers: {} }), 2);
    assert.equal(
      resolveRetryAfterSeconds({ data: { retryAfterSeconds: 99999 }, headers: {} }),
      3600,
    );
  });

  it('đọc được header dạng AxiosHeaders (có get)', () => {
    const headers = { get: (name: string) => (name === 'retry-after' ? '9' : undefined) };
    assert.equal(resolveRetryAfterSeconds({ data: null, headers }), 9);
  });

  it('rateLimitDeadline chỉ có với 429', () => {
    const limited = classifyNutritionError(
      httpError(429, { retryAfterSeconds: 30 }),
      'dish',
      5_000,
    );
    assert.equal(limited.retryAfterSeconds, 30);
    assert.equal(rateLimitDeadline(limited), 35_000);
    assert.equal(rateLimitDeadline(buildNutritionError('network', 'dish')), null);
  });
});
