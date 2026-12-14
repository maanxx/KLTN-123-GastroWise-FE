import { z } from 'zod';

/**
 * Hợp đồng Taste DNA với Core (BE `9b494df`):
 * - response `GET`/`PATCH /taste-dna/me`, `POST /taste-dna/quiz` = document Mongoose `TasteDnaProfile`
 *   ở dạng JSON (không có interceptor bọc `data`): 6 số 0–1, 3 mảng chuỗi, `budgetPreference`,
 *   `confidenceScore`, `interactionCount`, `createdAt`/`updatedAt` (timestamps), cùng `_id`/`userId`/`__v`;
 * - request: `UpdateTasteDnaDto` và `TasteQuizDto`. Core chạy `ValidationPipe({ whitelist: true })`,
 *   nên trường thừa bị bỏ. Ở Web, schema request là `.strict()`: trường lạ bị CHẶN trước khi gửi.
 */

const unitScore = z.number().finite().min(0).max(1);
const stringList = z.array(z.string());

export const tasteDnaProfileSchema = z.object({
  _id: z.string().optional(),
  userId: z.string().optional(),
  spicy: unitScore,
  sweet: unitScore,
  sour: unitScore,
  salty: unitScore,
  umami: unitScore,
  bitter: unitScore,
  favoriteCuisines: stringList.default([]),
  dietaryRestrictions: stringList.default([]),
  dislikedIngredients: stringList.default([]),
  // Schema BE có enum, nhưng dữ liệu cũ có thể lệch: nhận chuỗi, UI chỉ chọn được 3 giá trị hợp lệ.
  budgetPreference: z.string(),
  confidenceScore: unitScore,
  interactionCount: z.number().int().min(0),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type TasteDnaProfile = z.infer<typeof tasteDnaProfileSchema>;

export const tasteBudgetSchema = z.enum(['budget', 'medium', 'fine_dining']);

/** `PATCH /taste-dna/me`: mọi trường tùy chọn, đúng `UpdateTasteDnaDto`. */
export const tasteDnaUpdateSchema = z
  .object({
    spicy: unitScore.optional(),
    sweet: unitScore.optional(),
    sour: unitScore.optional(),
    salty: unitScore.optional(),
    umami: unitScore.optional(),
    bitter: unitScore.optional(),
    favoriteCuisines: stringList.optional(),
    dietaryRestrictions: stringList.optional(),
    dislikedIngredients: stringList.optional(),
    budgetPreference: tasteBudgetSchema.optional(),
  })
  .strict();

export type TasteDnaUpdatePayload = z.infer<typeof tasteDnaUpdateSchema>;

/**
 * `POST /taste-dna/quiz`, đúng `TasteQuizDto`. BE chỉ kiểm `budget` là chuỗi (schema Mongoose mới
 * có enum), nên Web chỉ cho gửi 3 giá trị hợp lệ để tránh lỗi validate khi lưu.
 */
export const tasteQuizSchema = z
  .object({
    spicyLevel: z.enum(['none', 'mild', 'medium', 'hot', 'extreme']),
    sweetTooth: z.enum(['low', 'moderate', 'high']),
    savoryPreference: z.enum(['light', 'balanced', 'rich_umami']),
    cuisines: stringList,
    dietary: stringList.optional(),
    budget: tasteBudgetSchema.optional(),
  })
  .strict();

export type TasteQuizPayload = z.infer<typeof tasteQuizSchema>;
