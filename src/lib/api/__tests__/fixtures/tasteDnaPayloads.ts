/**
 * Response mẫu đúng hình dạng JSON mà Core (BE `9b494df`) trả cho `/taste-dna/me`:
 * document Mongoose `TasteDnaProfile` (không bọc `data`), có `_id`, `userId`, `__v`, timestamps.
 */

/** Hồ sơ do `GET /taste-dna/me` tự tạo cho user mới (`TasteDnaService.getProfile`). */
export const DEFAULT_PROFILE = {
  _id: '6760a1b2c3d4e5f6a7b8c9d0',
  userId: '6760a1b2c3d4e5f6a7b8c9aa',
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
  createdAt: '2026-12-14T01:00:00.000Z',
  updatedAt: '2026-12-14T01:00:00.000Z',
  __v: 0,
};

/** Hồ sơ demo seed (`libs/shared/src/seeding/demo-seeder.ts`): createdAt = updatedAt nhưng có tương tác. */
export const SEEDED_PROFILE = {
  _id: '6760a1b2c3d4e5f6a7b8c9d1',
  userId: '6760a1b2c3d4e5f6a7b8c9ab',
  spicy: 0.3,
  sweet: 0.6,
  sour: 0.4,
  salty: 0.5,
  umami: 0.7,
  bitter: 0.2,
  favoriteCuisines: ['Món Chay', 'Thanh Đạm', 'Tráng Miệng'],
  dietaryRestrictions: ['vegetarian'],
  dislikedIngredients: [],
  budgetPreference: 'budget',
  confidenceScore: 0.85,
  interactionCount: 5,
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  __v: 0,
};

/** Hồ sơ đã qua EMA (`applyFeedbackEma`): số có nhiều chữ số thập phân. */
export const EMA_PROFILE = {
  ...SEEDED_PROFILE,
  spicy: 0.53875,
  sweet: 0.612345,
  interactionCount: 6,
  confidenceScore: 0.58,
  updatedAt: '2026-12-12T09:30:00.000Z',
};
