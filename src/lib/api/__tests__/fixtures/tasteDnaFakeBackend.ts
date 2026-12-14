import type { TasteDnaHttp } from '../../tasteDna.api';

/**
 * BE giả, có trạng thái, mô phỏng đúng `TasteDnaService` (BE `9b494df`) để kiểm luồng nhiều bước
 * (user mới, lưu, tải lại) mà không gọi mạng:
 * - GET `/taste-dna/me`: chưa có hồ sơ → tạo mặc định (6 × 0.5, ['Món Việt'], medium, 0.3, 0);
 * - PATCH: chỉ áp trường của `UpdateTasteDnaDto` (whitelist), độ tin cậy +0.1 (tối đa 1);
 * - POST `/taste-dna/quiz`: bảng quy đổi của `submitQuiz`, độ tin cậy = 0.55.
 * Lỗi được reject giống `axiosClient`: body lỗi của BE `{ statusCode, message, error }`.
 */

type Profile = Record<string, unknown> & {
  spicy: number;
  sweet: number;
  umami: number;
  confidenceScore: number;
  favoriteCuisines: string[];
  dietaryRestrictions: string[];
};

const UPDATE_FIELDS = [
  'spicy',
  'sweet',
  'sour',
  'salty',
  'umami',
  'bitter',
  'favoriteCuisines',
  'dietaryRestrictions',
  'dislikedIngredients',
  'budgetPreference',
];

export interface FakeRequest {
  method: 'GET' | 'PATCH' | 'POST';
  url: string;
  body?: unknown;
}

export interface FakeTasteDnaBackend {
  http: TasteDnaHttp;
  requests: FakeRequest[];
  /** Hồ sơ đang lưu (null = user chưa có hồ sơ). */
  stored(): Profile | null;
  /** Lần gọi kế tiếp tới method này sẽ lỗi với body cho trước. */
  failNext(method: FakeRequest['method'], errorBody: unknown): void;
}

export function createFakeTasteDnaBackend(initial: Record<string, unknown> | null = null): FakeTasteDnaBackend {
  let profile: Profile | null = initial ? (structuredClone(initial) as Profile) : null;
  let clock = Date.parse('2026-12-14T02:00:00.000Z');
  const failures = new Map<string, unknown>();
  const requests: FakeRequest[] = [];

  const tick = () => {
    clock += 60_000;
    return new Date(clock).toISOString();
  };

  const ensureProfile = (): Profile => {
    if (!profile) {
      const now = tick();
      profile = {
        _id: 'fake-profile-id',
        userId: 'fake-user-id',
        spicy: 0.5,
        sweet: 0.5,
        sour: 0.5,
        salty: 0.5,
        umami: 0.5,
        bitter: 0.5,
        favoriteCuisines: ['Món Việt'],
        dietaryRestrictions: [],
        dislikedIngredients: [],
        budgetPreference: 'medium',
        confidenceScore: 0.3,
        interactionCount: 0,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      };
    }
    return profile;
  };

  const maybeFail = async (method: FakeRequest['method']) => {
    if (failures.has(method)) {
      const body = failures.get(method);
      failures.delete(method);
      throw body;
    }
  };

  const snapshot = () => structuredClone(ensureProfile());

  const http: TasteDnaHttp = {
    async get(url) {
      requests.push({ method: 'GET', url });
      await maybeFail('GET');
      return snapshot();
    },
    async patch(url, body) {
      requests.push({ method: 'PATCH', url, body });
      await maybeFail('PATCH');
      const current = ensureProfile();
      for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
        if (UPDATE_FIELDS.includes(key) && value !== undefined) current[key] = value;
      }
      current.confidenceScore = Math.min(1, current.confidenceScore + 0.1);
      current.updatedAt = tick();
      return snapshot();
    },
    async post(url, body) {
      requests.push({ method: 'POST', url, body });
      await maybeFail('POST');
      const dto = body as {
        spicyLevel: string;
        sweetTooth: string;
        savoryPreference: string;
        cuisines: string[];
        dietary?: string[];
        budget?: string;
      };
      const current = ensureProfile();
      const spicyMap: Record<string, number> = { none: 0.1, mild: 0.35, medium: 0.65, hot: 0.85, extreme: 1.0 };
      const sweetMap: Record<string, number> = { low: 0.25, moderate: 0.55, high: 0.85 };
      const umamiMap: Record<string, number> = { light: 0.3, balanced: 0.6, rich_umami: 0.9 };
      current.spicy = spicyMap[dto.spicyLevel] ?? 0.5;
      current.sweet = sweetMap[dto.sweetTooth] ?? 0.5;
      current.umami = umamiMap[dto.savoryPreference] ?? 0.6;
      if (dto.cuisines && dto.cuisines.length > 0) current.favoriteCuisines = dto.cuisines;
      if (dto.dietary) current.dietaryRestrictions = dto.dietary;
      if (dto.budget) current.budgetPreference = dto.budget;
      current.confidenceScore = 0.55;
      current.updatedAt = tick();
      return snapshot();
    },
  };

  return {
    http,
    requests,
    stored: () => (profile ? structuredClone(profile) : null),
    failNext: (method, errorBody) => {
      failures.set(method, errorBody);
    },
  };
}
