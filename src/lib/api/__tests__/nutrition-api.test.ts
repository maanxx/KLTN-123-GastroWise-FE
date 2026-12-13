import assert from 'node:assert/strict';
import {
  createServer,
  type IncomingHttpHeaders,
  type Server,
  type ServerResponse,
} from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

import { AUTH_TOKEN_KEY, getAuthToken } from '../../utils/storage';
import { createNutritionApi, createNutritionHttpClient } from '../nutrition.api';
import { NutritionApiError, type NutritionErrorKind } from '../nutritionErrors';
import {
  DISH_LIST,
  DISH_PHO_BO,
  DISH_PHO_BO_WITH_REFERENCE,
  INGREDIENT_ONION_RAW,
  PORTION_PHO_BO_GRAMS,
  SYNTHETIC_OFFICIAL_PORTION_SIZE_M,
  SYNTHETIC_OFFICIAL_PORTION_SIZE_S,
} from './fixtures/nutritionPayloads';

import type { NutritionPortionRequest } from '../../validation/schemas/nutrition.schema';
import type { AddressInfo } from 'node:net';

/**
 * API client chạy thật (axios, adapter http của Node) với một Core giả lập ở 127.0.0.1.
 */

interface RecordedRequest {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

type Handler = (request: RecordedRequest, response: ServerResponse) => void;

let server: Server;
let baseURL: string;
let handler: Handler = (_request, response) => sendJson(response, 500, {});
const requests: RecordedRequest[] = [];

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  if (response.destroyed) return;
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  response.end(JSON.stringify(body));
}

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  handler = (_request, response) => sendJson(response, status, body, headers);
}

before(async () => {
  server = createServer((incoming, response) => {
    let body = '';
    incoming.on('data', (chunk) => {
      body += chunk;
    });
    incoming.on('end', () => {
      const recorded = {
        method: incoming.method ?? '',
        url: incoming.url ?? '',
        headers: incoming.headers,
        body,
      };
      requests.push(recorded);
      handler(recorded, response);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  requests.length = 0;
});

function api(timeoutMs?: number) {
  return createNutritionApi(createNutritionHttpClient({ baseURL, timeoutMs }));
}

async function rejectsWith(promise: Promise<unknown>, kind: NutritionErrorKind) {
  let caught: unknown;
  await promise.catch((error: unknown) => {
    caught = error;
  });
  assert.ok(
    caught instanceof NutritionApiError,
    `phải là NutritionApiError, nhận ${String(caught)}`,
  );
  assert.equal(caught.info.kind, kind);
  return caught.info;
}

describe('nutrition API client: request gửi đi', () => {
  it('GET danh sách món đúng path, không gửi Authorization/Cookie/key nội bộ', async () => {
    respond(200, DISH_LIST);
    const result = await api().listDishes();
    assert.equal(result.dishes.length, 5);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'GET');
    assert.equal(requests[0].url, '/api/v1/nutrition/dishes');
    assert.equal(requests[0].headers.authorization, undefined);
    assert.equal(requests[0].headers.cookie, undefined);
    assert.equal(requests[0].headers['x-internal-ai-key'], undefined);
    assert.match(String(requests[0].headers.accept), /application\/json/);
  });

  it('không gắn token kể cả khi người dùng đã đăng nhập; 401 không chuyển /login', async () => {
    const storage = {
      getItem: (key: string) => (key === AUTH_TOKEN_KEY ? 'user-jwt-token' : null),
    };
    const location = { href: 'http://localhost:3000/ai-nutri', pathname: '/ai-nutri' };
    const globals = globalThis as Record<string, unknown>;
    globals.window = { localStorage: storage, sessionStorage: storage, location };
    globals.localStorage = storage;
    globals.sessionStorage = storage;
    try {
      // Đối chứng: với mock này app coi như đã đăng nhập (có token).
      assert.equal(getAuthToken(), 'user-jwt-token');
      respond(401, { message: 'Unauthorized', statusCode: 401 });
      const info = await rejectsWith(api().listDishes(), 'unauthorized');
      assert.equal(requests[0].headers.authorization, undefined);
      assert.equal(location.href, 'http://localhost:3000/ai-nutri');
      assert.equal(info.retryable, true);
    } finally {
      delete globals.window;
      delete globals.localStorage;
      delete globals.sessionStorage;
    }
  });

  it('chi tiết món: chỉ gửi include_reference_values=true khi xem tham chiếu', async () => {
    respond(200, DISH_PHO_BO);
    const dish = await api().getDish('pho_bo', false);
    assert.equal(dish.official, false);
    assert.equal(requests[0].url, '/api/v1/nutrition/dishes/pho_bo');

    respond(200, DISH_PHO_BO_WITH_REFERENCE);
    const withReference = await api().getDish('pho_bo', true);
    assert.equal(withReference.reference_values_included, true);
    assert.equal(requests[1].url, '/api/v1/nutrition/dishes/pho_bo?include_reference_values=true');
  });

  it('nguyên liệu: đúng path', async () => {
    respond(200, INGREDIENT_ONION_RAW);
    const ingredient = await api().getIngredient('onion_raw');
    assert.equal(ingredient.official, true);
    assert.equal(requests[0].url, '/api/v1/nutrition/ingredients/onion_raw');
  });

  it('khẩu phần: POST body chỉ gồm unit + amount hoặc size', async () => {
    respond(200, PORTION_PHO_BO_GRAMS);
    const portion = await api().calculatePortion('pho_bo', { unit: 'grams', amount: 350 });
    assert.equal(portion.portion.nutrients, null);
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].url, '/api/v1/nutrition/dishes/pho_bo/portion');
    assert.deepEqual(JSON.parse(requests[0].body), { unit: 'grams', amount: 350 });
    assert.match(String(requests[0].headers['content-type']), /application\/json/);

    respond(200, SYNTHETIC_OFFICIAL_PORTION_SIZE_M);
    await api().calculatePortion('bot_chien', { unit: 'size', size: 'M' });
    assert.deepEqual(JSON.parse(requests[1].body), { unit: 'size', size: 'M' });
  });

  it('input sai: không gửi request nào', async () => {
    await rejectsWith(api().getDish('Pho Bo', false), 'invalid_input');
    await rejectsWith(api().getIngredient('../admin'), 'invalid_input');
    await rejectsWith(
      api().calculatePortion('pho_bo', { unit: 'grams', amount: 0 }),
      'invalid_input',
    );
    const withExtra = {
      unit: 'grams',
      amount: 100,
      official: true,
    } as unknown as NutritionPortionRequest;
    await rejectsWith(api().calculatePortion('pho_bo', withExtra), 'invalid_input');
    assert.equal(requests.length, 0);
  });
});

describe('nutrition API client: response sai contract', () => {
  it('200 nhưng là HTML hoặc JSON sai contract → invalid_response', async () => {
    handler = (_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.end('<html><body>Service starting</body></html>');
    };
    await rejectsWith(api().listDishes(), 'invalid_response');

    respond(200, { ...DISH_PHO_BO, official: true });
    await rejectsWith(api().getDish('pho_bo', false), 'invalid_response');
  });

  it('response của món khác, hoặc có số tham chiếu khi không yêu cầu → invalid_response', async () => {
    respond(200, DISH_PHO_BO);
    await rejectsWith(api().getDish('goi_cuon', false), 'invalid_response');

    respond(200, DISH_PHO_BO_WITH_REFERENCE);
    await rejectsWith(api().getDish('pho_bo', false), 'invalid_response');

    respond(200, INGREDIENT_ONION_RAW);
    await rejectsWith(api().getIngredient('cooking_oil'), 'invalid_response');
  });

  it('khẩu phần trả về không khớp khẩu phần đã gửi → invalid_response', async () => {
    respond(200, SYNTHETIC_OFFICIAL_PORTION_SIZE_S);
    await rejectsWith(
      api().calculatePortion('bot_chien', { unit: 'size', size: 'M' }),
      'invalid_response',
    );

    respond(200, PORTION_PHO_BO_GRAMS);
    await rejectsWith(
      api().calculatePortion('pho_bo', { unit: 'grams', amount: 200 }),
      'invalid_response',
    );
  });
});

describe('nutrition API client: lỗi HTTP, timeout, mạng', () => {
  it('404 route chưa có vs 404 món/nguyên liệu không có', async () => {
    respond(404, {
      message: 'Cannot GET /api/v1/nutrition/dishes',
      error: 'Not Found',
      statusCode: 404,
    });
    await rejectsWith(api().listDishes(), 'api_unavailable');

    respond(404, { message: 'Không tìm thấy món ăn trong dữ liệu dinh dưỡng', statusCode: 404 });
    const dish = await rejectsWith(api().getDish('mon_la', false), 'not_found');
    assert.equal(dish.title, 'Không tìm thấy món ăn');
    assert.equal(dish.retryable, false);

    respond(404, {
      message: 'Không tìm thấy nguyên liệu trong dữ liệu dinh dưỡng',
      statusCode: 404,
    });
    await rejectsWith(api().getIngredient('nope'), 'not_found');
  });

  it('403, 429 (body hoặc header), 500, 503', async () => {
    respond(403, { message: 'Forbidden', statusCode: 403 });
    await rejectsWith(api().listDishes(), 'forbidden');

    respond(429, {
      statusCode: 429,
      message: 'Bạn gửi quá nhiều yêu cầu tra cứu dinh dưỡng. Vui lòng thử lại sau.',
      retryAfterSeconds: 42,
    });
    const limited = await rejectsWith(api().listDishes(), 'rate_limited');
    assert.equal(limited.retryAfterSeconds, 42);

    respond(429, { statusCode: 429 }, { 'Retry-After': '17' });
    assert.equal((await rejectsWith(api().listDishes(), 'rate_limited')).retryAfterSeconds, 17);

    respond(500, { message: 'Internal server error', statusCode: 500 });
    await rejectsWith(api().listDishes(), 'server_error');

    respond(503, { message: 'Dịch vụ dinh dưỡng tạm thời không khả dụng', statusCode: 503 });
    const unavailable = await rejectsWith(api().listDishes(), 'service_unavailable');
    assert.equal(unavailable.title, 'Dịch vụ dinh dưỡng tạm thời không khả dụng');
  });

  it('400 của khẩu phần dùng câu riêng', async () => {
    respond(400, { message: ['amount must be <= 5000'], statusCode: 400 });
    const info = await rejectsWith(
      api().calculatePortion('pho_bo', { unit: 'grams', amount: 100 }),
      'invalid_input',
    );
    assert.equal(info.title, 'Khẩu phần không hợp lệ');
  });

  it('timeout', async () => {
    handler = (_request, response) => {
      setTimeout(() => sendJson(response, 200, DISH_LIST), 1_000);
    };
    await rejectsWith(api(150).listDishes(), 'timeout');
  });

  it('mất kết nối (cổng không có máy chủ)', async () => {
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', () => resolve()));
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((resolve) => closed.close(() => resolve()));
    const offline = createNutritionApi(
      createNutritionHttpClient({ baseURL: `http://127.0.0.1:${port}/api/v1` }),
    );
    await rejectsWith(offline.listDishes(), 'network');
  });

  it('thông báo không chứa URL, cổng hay message thô của server', async () => {
    respond(500, { message: `upstream ${baseURL} failed`, statusCode: 500 });
    const info = await rejectsWith(api().listDishes(), 'server_error');
    const shown = JSON.stringify(info);
    assert.doesNotMatch(shown, /127\.0\.0\.1|upstream|api\/v1/);
  });
});
