import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MutationObserver, QueryClient } from '@tanstack/react-query';

import {
  buildTasteDnaUpdatePayload,
  isUntouchedTasteProfile,
  profileToForm,
} from '../../utils/tasteDnaForm';
import {
  tasteDnaProfileSchema,
  type TasteDnaProfile,
} from '../../validation/schemas/tasteDna.schema';
import {
  createTasteDnaApi,
  TASTE_DNA_ENDPOINTS,
  TasteDnaApiError,
  toTasteDnaError,
  type TasteDnaHttp,
} from '../tasteDna.api';
import {
  shouldRetryTasteDnaRequest,
  tasteDnaQuery,
  tasteDnaQueryKeys,
  tasteDnaUpdateMutation,
  tasteQuizMutation,
} from '../tasteDnaQueries';
import { createFakeTasteDnaBackend } from './fixtures/tasteDnaFakeBackend';
import { DEFAULT_PROFILE, SEEDED_PROFILE } from './fixtures/tasteDnaPayloads';

function recordingHttp(response: unknown = DEFAULT_PROFILE) {
  const calls: { method: string; url: string; body?: unknown; config?: unknown }[] = [];
  const http: TasteDnaHttp = {
    get: async (url, config) => {
      calls.push({ method: 'GET', url, config });
      return response;
    },
    patch: async (url, body) => {
      calls.push({ method: 'PATCH', url, body });
      return response;
    },
    post: async (url, body) => {
      calls.push({ method: 'POST', url, body });
      return response;
    },
  };
  return { http, calls };
}

function rejectingHttp(error: unknown): TasteDnaHttp {
  const fail = async () => {
    throw error;
  };
  return { get: fail, patch: fail, post: fail };
}

describe('tasteDnaProfileSchema (hợp đồng response Core)', () => {
  it('nhận document Mongoose thật: _id, userId, __v, timestamps', () => {
    const parsed = tasteDnaProfileSchema.parse(DEFAULT_PROFILE);
    assert.equal(parsed.spicy, 0.5);
    assert.deepEqual(parsed.favoriteCuisines, ['Món Việt']);
    assert.equal(parsed.createdAt, DEFAULT_PROFILE.createdAt);
    assert.equal('__v' in parsed, false, 'trường ngoài hợp đồng bị bỏ');
  });

  it('thiếu mảng thì mặc định rỗng; số ngoài 0–1 hoặc thiếu số thì từ chối', () => {
    const { favoriteCuisines: _f, ...withoutList } = SEEDED_PROFILE;
    assert.deepEqual(tasteDnaProfileSchema.parse(withoutList).favoriteCuisines, []);
    assert.equal(tasteDnaProfileSchema.safeParse({ ...SEEDED_PROFILE, spicy: 1.2 }).success, false);
    const { umami: _u, ...withoutUmami } = SEEDED_PROFILE;
    assert.equal(tasteDnaProfileSchema.safeParse(withoutUmami).success, false);
    assert.equal(tasteDnaProfileSchema.safeParse(null).success, false);
  });
});

describe('createTasteDnaApi', () => {
  it('GET /taste-dna/me, truyền signal', async () => {
    const { http, calls } = recordingHttp();
    const controller = new AbortController();
    const profile = await createTasteDnaApi(http).getMine({ signal: controller.signal });
    assert.equal(profile.confidenceScore, 0.3);
    assert.deepEqual(calls, [{ method: 'GET', url: '/taste-dna/me', config: { signal: controller.signal } }]);
    assert.equal(TASTE_DNA_ENDPOINTS.me, '/taste-dna/me');
  });

  it('PATCH /taste-dna/me chỉ gửi trường của UpdateTasteDnaDto', async () => {
    const { http, calls } = recordingHttp();
    await createTasteDnaApi(http).updateMine({ spicy: 0.8, dislikedIngredients: ['hành'] });
    assert.deepEqual(calls, [
      { method: 'PATCH', url: '/taste-dna/me', body: { spicy: 0.8, dislikedIngredients: ['hành'] } },
    ]);
  });

  it('chặn trường lạ, số ngoài 0–1, ngân sách sai và payload rỗng: không gọi mạng', async () => {
    const { http, calls } = recordingHttp();
    const api = createTasteDnaApi(http);
    const bad: unknown[] = [
      { spicy: 0.5, confidenceScore: 1 },
      { userId: 'x' },
      { spicy: 1.5 },
      { budgetPreference: 'luxury' },
      {},
    ];
    for (const payload of bad) {
      await assert.rejects(
        api.updateMine(payload as never),
        (e: unknown) => e instanceof TasteDnaApiError && e.kind === 'invalid_request',
      );
    }
    assert.equal(calls.length, 0);
  });

  it('POST /taste-dna/quiz đúng TasteQuizDto; chặn giá trị ngoài bảng quy đổi', async () => {
    const { http, calls } = recordingHttp();
    const api = createTasteDnaApi(http);
    const quiz = {
      spicyLevel: 'hot',
      sweetTooth: 'low',
      savoryPreference: 'balanced',
      cuisines: ['Món Việt Truyền Thống'],
      dietary: [],
      budget: 'medium',
    } as const;
    await api.submitQuiz({ ...quiz, cuisines: [...quiz.cuisines], dietary: [] });
    assert.deepEqual(calls[0], { method: 'POST', url: '/taste-dna/quiz', body: quiz });
    await assert.rejects(api.submitQuiz({ ...quiz, cuisines: [], spicyLevel: 'lava' } as never));
    await assert.rejects(api.submitQuiz({ ...quiz, cuisines: [], budget: 'cheap' } as never));
    assert.equal(calls.length, 1);
  });

  it('response sai định dạng → lỗi invalid_response (không đưa dữ liệu lạ lên UI)', async () => {
    const { http } = recordingHttp({ data: DEFAULT_PROFILE });
    await assert.rejects(
      createTasteDnaApi(http).getMine(),
      (e: unknown) => e instanceof TasteDnaApiError && e.kind === 'invalid_response',
    );
  });

  it('lỗi do axiosClient reject (body BE hoặc lỗi axios) → thông báo tiếng Việt theo loại', async () => {
    const cases: [unknown, string][] = [
      [{ statusCode: 400, message: ['spicy must not be greater than 1'], error: 'Bad Request' }, 'invalid_request'],
      [{ statusCode: 401, message: 'Unauthorized' }, 'unauthorized'],
      [{ statusCode: 404, message: 'User ID "x" không hợp lệ.' }, 'not_found'],
      [{ statusCode: 500, message: 'Internal server error' }, 'server_error'],
      [{ code: 'ECONNABORTED', message: 'timeout of 15000ms exceeded' }, 'timeout'],
      [{ code: 'ERR_NETWORK', message: 'Network Error' }, 'network'],
      [new Error('boom'), 'unknown'],
    ];
    for (const [raw, kind] of cases) {
      await assert.rejects(createTasteDnaApi(rejectingHttp(raw)).getMine(), (e: unknown) => {
        assert.ok(e instanceof TasteDnaApiError);
        assert.equal(e.kind, kind);
        assert.ok(e.message.length > 0);
        return true;
      });
    }
    assert.match(
      toTasteDnaError({ statusCode: 400, message: ['a', 'b'] }).message,
      /không hợp lệ\. \(a, b\)/,
    );
  });

  it('chỉ tự thử lại 1 lần cho lỗi mạng/timeout/5xx', () => {
    const net = new TasteDnaApiError('network', 'x');
    assert.equal(shouldRetryTasteDnaRequest(0, net), true);
    assert.equal(shouldRetryTasteDnaRequest(1, net), false);
    assert.equal(shouldRetryTasteDnaRequest(0, new TasteDnaApiError('unauthorized', 'x')), false);
    assert.equal(shouldRetryTasteDnaRequest(0, new TasteDnaApiError('invalid_response', 'x')), false);
  });
});

async function fetchMine(client: QueryClient, http: TasteDnaHttp): Promise<TasteDnaProfile> {
  return client.fetchQuery(tasteDnaQuery(createTasteDnaApi(http)));
}

function updateObserver(client: QueryClient, http: TasteDnaHttp) {
  return new MutationObserver(client, tasteDnaUpdateMutation(createTasteDnaApi(http), client));
}

describe('Luồng lưu với BE giả có trạng thái', () => {
  it('user chưa có Taste DNA: GET tạo hồ sơ mặc định → trang coi là "chưa thiết lập"', async () => {
    const backend = createFakeTasteDnaBackend(null);
    assert.equal(backend.stored(), null);
    const profile = await fetchMine(new QueryClient(), backend.http);
    assert.ok(backend.stored(), 'GET đã tạo hồ sơ (giống BE)');
    assert.equal(isUntouchedTasteProfile(profile), true);
    assert.deepEqual(profile.favoriteCuisines, ['Món Việt']);
  });

  it('user đã có Taste DNA (demo seed): hiển thị đúng dữ liệu, không coi là "chưa thiết lập"', async () => {
    const backend = createFakeTasteDnaBackend(SEEDED_PROFILE);
    const profile = await fetchMine(new QueryClient(), backend.http);
    assert.equal(isUntouchedTasteProfile(profile), false);
    const form = profileToForm(profile);
    assert.deepEqual(form.dietaryRestrictions, ['vegetarian']);
    assert.equal(form.budgetPreference, 'budget');
    assert.deepEqual(buildTasteDnaUpdatePayload(profile, form), {}, 'mở trang không tạo thay đổi');
  });

  it('lưu thành công → cache = hồ sơ BE trả về; tải lại trang (client mới) thấy dữ liệu đã lưu', async () => {
    const backend = createFakeTasteDnaBackend(null);
    const client = new QueryClient();
    const profile = await fetchMine(client, backend.http);

    const form = profileToForm(profile);
    form.scores.spicy = 0.9;
    form.dislikedIngredients = ['Ngò', 'đậu phộng'];
    form.budgetPreference = 'fine_dining';
    const payload = buildTasteDnaUpdatePayload(profile, form);
    assert.deepEqual(payload, { spicy: 0.9, dislikedIngredients: ['Ngò', 'đậu phộng'], budgetPreference: 'fine_dining' });

    const saved = await updateObserver(client, backend.http).mutate(payload);
    assert.equal(saved.spicy, 0.9);
    assert.deepEqual(client.getQueryData(tasteDnaQueryKeys.mine()), saved);
    assert.equal(isUntouchedTasteProfile(saved), false, 'sau khi lưu không còn là "chưa thiết lập"');
    assert.ok(Math.abs(saved.confidenceScore - 0.4) < 1e-9, 'BE tăng độ tin cậy +0.1');

    // Tải lại: QueryClient mới, GET lại từ BE.
    const reloaded = await fetchMine(new QueryClient(), backend.http);
    assert.equal(reloaded.spicy, 0.9);
    assert.deepEqual(reloaded.dislikedIngredients, ['Ngò', 'đậu phộng']);
    assert.equal(reloaded.budgetPreference, 'fine_dining');
    assert.equal(reloaded.sweet, 0.5, 'trường không đổi giữ nguyên');

    const patch = backend.requests.find((r) => r.method === 'PATCH');
    assert.deepEqual(patch?.body, payload, 'chỉ gửi trường đã đổi');
  });

  it('lưu thất bại → reject, cache và dữ liệu BE giữ nguyên (không có kết quả "thành công")', async () => {
    const backend = createFakeTasteDnaBackend(SEEDED_PROFILE);
    const client = new QueryClient();
    const before = await fetchMine(client, backend.http);

    backend.failNext('PATCH', { statusCode: 500, message: 'Internal server error' });
    const observer = updateObserver(client, backend.http);
    let succeeded = false;
    await assert.rejects(
      observer.mutate({ spicy: 0.1 }).then(() => {
        succeeded = true;
      }),
      (e: unknown) => e instanceof TasteDnaApiError && e.kind === 'server_error',
    );
    assert.equal(succeeded, false);
    assert.equal(observer.getCurrentResult().status, 'error');
    assert.deepEqual(client.getQueryData(tasteDnaQueryKeys.mine()), before);
    assert.equal(backend.stored()?.spicy, SEEDED_PROFILE.spicy);
  });

  it('GET lỗi → query lỗi, không có dữ liệu giả', async () => {
    const backend = createFakeTasteDnaBackend(SEEDED_PROFILE);
    backend.failNext('GET', { statusCode: 401, message: 'Unauthorized' });
    const client = new QueryClient();
    await assert.rejects(fetchMine(client, backend.http), (e: unknown) => {
      return e instanceof TasteDnaApiError && e.kind === 'unauthorized';
    });
    assert.equal(client.getQueryData(tasteDnaQueryKeys.mine()), undefined);
  });

  it('quiz: BE quy đổi cay/ngọt/đậm đà, giữ chua/mặn/đắng; cache cập nhật theo response', async () => {
    const backend = createFakeTasteDnaBackend(SEEDED_PROFILE);
    const client = new QueryClient();
    await fetchMine(client, backend.http);
    const observer = new MutationObserver(
      client,
      tasteQuizMutation(createTasteDnaApi(backend.http), client),
    );
    const saved = await observer.mutate({
      spicyLevel: 'extreme',
      sweetTooth: 'low',
      savoryPreference: 'light',
      cuisines: ['Món Thái Cay'],
      dietary: ['Không cay'],
      budget: 'medium',
    });
    assert.equal(saved.spicy, 1);
    assert.equal(saved.sweet, 0.25);
    assert.equal(saved.umami, 0.3);
    assert.equal(saved.sour, SEEDED_PROFILE.sour);
    assert.equal(saved.confidenceScore, 0.55);
    assert.deepEqual(saved.dietaryRestrictions, ['Không cay']);
    assert.deepEqual(client.getQueryData(tasteDnaQueryKeys.mine()), saved);
  });
});
