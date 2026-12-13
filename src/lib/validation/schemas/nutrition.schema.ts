import { z } from 'zod';

import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';

/**
 * Schema zod cho contract Nutrition: Core N3a chuyển nguyên payload của AI N2b
 * (`DishListResponse`, `DishResponse`, `PortionResponse`, `IngredientResponse`).
 *
 * Nguyên tắc (Q155, Q164, Q169b):
 * - Kiểm chặt mọi trường quyết định việc hiển thị số: `official`, `data_quality`, số liệu,
 *   `blockers`, `reference_values_included`, `reference_notice`. Sai contract thì cả response
 *   bị coi là không hợp lệ và UI không hiển thị gì từ response đó.
 * - Số dinh dưỡng là `number | null`: `null` = chưa biết, không bao giờ đổi thành 0.
 *   Thiếu trường (undefined) cũng là sai contract.
 * - Trường chỉ để mô tả (tên tiếng Anh, ghi chú, trích dẫn) được phép thiếu.
 */

const keySchema = z.string().regex(NUTRITION_CONFIG.KEY_PATTERN);

export const dataQualitySchema = z.enum(['no_data', 'reference_proxy', 'recipe_derived']);
export const matchQualitySchema = z.enum(['exact', 'close', 'proxy', 'unmapped']);
export const portionUnitSchema = z.enum(['grams', 'size', 'count']);
export const portionSizeSchema = z.enum(['S', 'M', 'L']);

/** Một chỉ số: số hữu hạn ≥ 0 hoặc `null` (chưa biết). */
const nutrientValueSchema = z.number().finite().nonnegative().nullable();

export const nutrientValuesSchema = z.object({
  energy_kcal: nutrientValueSchema,
  protein_g: nutrientValueSchema,
  carbs_g: nutrientValueSchema,
  fat_g: nutrientValueSchema,
});

export const sourceCitationSchema = z.object({
  source_id: z.string().min(1),
  name: z.string().nullish(),
  license: z.string().min(1),
  url: z.string().nullish(),
  citation: z.string().nullish(),
  verification: z.string().nullish(),
  usable_for_values: z.boolean(),
  food_id: z.string().min(1),
  food_code: z.string().nullish(),
  description: z.string(),
});

const contributionSchema = z.object({
  ingredient_id: keySchema,
  grams: z.number().finite().positive(),
  match_quality: matchQualitySchema,
  match_note: z.string().nullish(),
  source: sourceCitationSchema,
  nutrients: nutrientValuesSchema,
});

const dishReferenceSchema = z.object({
  source: sourceCitationSchema,
  match_quality: matchQualitySchema,
  match_note: z.string(),
  per_100g: nutrientValuesSchema.nullable(),
  portions: z.record(z.string(), z.number().finite().positive()),
});

const recipeProvenanceSchema = z.object({
  status: z.enum(['pending_weighing', 'weighed']),
  measured_by: z.string().nullish(),
  measured_on: z.string().nullish(),
});

const dishNutritionSchema = z.object({
  dish_key: keySchema,
  found: z.boolean(),
  data_quality: dataQualitySchema,
  blockers: z.array(z.string()),
  per_100g: nutrientValuesSchema.nullable(),
  recipe_grams: z.number().finite().positive().nullable(),
  serving_grams: z.number().finite().positive().nullable(),
  per_serving: nutrientValuesSchema.nullable(),
  contributions: z.array(contributionSchema),
  match_notes: z.record(z.string(), z.string()),
  references: z.array(dishReferenceSchema),
  recipe: recipeProvenanceSchema.nullable(),
  assumptions: z.array(z.string()),
});

function addContractIssue(ctx: z.RefinementCtx, message: string): void {
  ctx.addIssue({ code: z.ZodIssueCode.custom, message });
}

/**
 * `GET /nutrition/dishes/:dishKey`.
 * Bất biến (theo validator `DishNutrition` của AI):
 * - `official` phải trùng `data_quality === 'recipe_derived'`;
 * - món không chính thức không được mang số chính thức nào;
 * - số tham chiếu FNDDS chỉ có khi `reference_values_included = true`, và khi đó bắt buộc có
 *   `reference_notice` (Q169b).
 */
export const dishResponseSchema = z
  .object({
    nutrition: dishNutritionSchema,
    official: z.boolean(),
    reference_values_included: z.boolean(),
    reference_notice: z.string().nullable(),
  })
  .superRefine((value, ctx) => {
    const nutrition = value.nutrition;
    if (!nutrition.found) {
      addContractIssue(ctx, 'found=false trong response 200');
    }
    if (value.official !== (nutrition.data_quality === 'recipe_derived')) {
      addContractIssue(ctx, 'official không khớp data_quality');
    }
    if (value.official) {
      if (!nutrition.per_100g || !nutrition.recipe_grams || nutrition.contributions.length === 0) {
        addContractIssue(ctx, 'món chính thức thiếu số liệu chính thức');
      }
      if (nutrition.blockers.length > 0) {
        addContractIssue(ctx, 'món chính thức vẫn còn blockers');
      }
    } else {
      const carriesOfficialNumbers =
        nutrition.per_100g !== null ||
        nutrition.per_serving !== null ||
        nutrition.recipe_grams !== null ||
        nutrition.serving_grams !== null ||
        nutrition.contributions.length > 0;
      if (carriesOfficialNumbers) {
        addContractIssue(ctx, 'món không chính thức mang số liệu chính thức');
      }
    }
    if (value.reference_values_included) {
      if (!value.reference_notice || value.reference_notice.trim() === '') {
        addContractIssue(ctx, 'có số tham chiếu nhưng thiếu reference_notice');
      }
    } else {
      const leaksReferenceNumbers = nutrition.references.some(
        (reference) => reference.per_100g !== null || Object.keys(reference.portions).length > 0,
      );
      if (leaksReferenceNumbers) {
        addContractIssue(ctx, 'số tham chiếu xuất hiện khi chưa yêu cầu');
      }
    }
  });

const dishSummarySchema = z
  .object({
    dish_key: keySchema,
    model_class: z.string().nullish(),
    name_vi: z.string().min(1),
    name_en: z.string().nullish(),
    data_quality: dataQualitySchema,
    official: z.boolean(),
    blockers: z.array(z.string()),
  })
  .superRefine((value, ctx) => {
    if (value.official !== (value.data_quality === 'recipe_derived')) {
      addContractIssue(ctx, 'official không khớp data_quality');
    }
  });

/** `GET /nutrition/dishes`. */
export const dishListResponseSchema = z
  .object({
    dishes: z.array(dishSummarySchema),
    recipe_provenance_blockers: z.array(z.string()),
  })
  .superRefine((value, ctx) => {
    const keys = value.dishes.map((dish) => dish.dish_key);
    if (new Set(keys).size !== keys.length) {
      addContractIssue(ctx, 'trùng dish_key trong danh sách');
    }
  });

const portionResultSchema = z.object({
  dish_key: keySchema,
  unit: portionUnitSchema,
  amount: z.number().finite().positive().nullable(),
  size: portionSizeSchema.nullable(),
  grams: z.number().finite().positive().nullable(),
  portion_source: z.enum(['default_portion', 'count_based', 'user_confirmed']).nullable(),
  nutrients: nutrientValuesSchema.nullable(),
  reason: z.string().nullable(),
});

/** `POST /nutrition/dishes/:dishKey/portion` (200). */
export const portionResponseSchema = z
  .object({
    dish_key: keySchema,
    data_quality: dataQualitySchema,
    official: z.boolean(),
    portion: portionResultSchema,
    blockers: z.array(z.string()),
  })
  .superRefine((value, ctx) => {
    if (value.official !== (value.data_quality === 'recipe_derived')) {
      addContractIssue(ctx, 'official không khớp data_quality');
    }
    if (value.portion.dish_key !== value.dish_key) {
      addContractIssue(ctx, 'portion.dish_key khác dish_key');
    }
    if (!value.official && value.portion.nutrients !== null) {
      addContractIssue(ctx, 'món không chính thức có số cho khẩu phần');
    }
    if (value.portion.nutrients !== null && value.portion.grams === null) {
      addContractIssue(ctx, 'có số cho khẩu phần nhưng thiếu số gram');
    }
  });

const ingredientLookupSchema = z.object({
  ingredient_id: keySchema,
  found: z.boolean(),
  name_vi: z.string().nullish(),
  name_en: z.string().nullish(),
  state: z.enum(['raw', 'cooked', 'processed']).nullish(),
  match_quality: matchQualitySchema.nullish(),
  match_note: z.string().nullish(),
  source: sourceCitationSchema.nullish(),
  per_100g: nutrientValuesSchema,
  eligible_for_recipe: z.boolean(),
  blockers: z.array(z.string()),
});

/** `GET /nutrition/ingredients/:ingredientId`. Số chỉ có khi `official = true` (AI N2b mục 2). */
export const ingredientResponseSchema = z
  .object({
    ingredient: ingredientLookupSchema,
    official: z.boolean(),
  })
  .superRefine((value, ctx) => {
    const ingredient = value.ingredient;
    if (!ingredient.found) {
      addContractIssue(ctx, 'found=false trong response 200');
    }
    if (value.official !== (ingredient.found && ingredient.eligible_for_recipe)) {
      addContractIssue(ctx, 'official không khớp found/eligible_for_recipe');
    }
    if (
      !value.official &&
      Object.values(ingredient.per_100g).some((nutrient) => nutrient !== null)
    ) {
      addContractIssue(ctx, 'nguyên liệu không chính thức mang số liệu');
    }
  });

const MAX_GRAMS = NUTRITION_CONFIG.PORTION_MAX_GRAMS;
/** "5.000": cùng kiểu số vi-VN với helper text và kết quả hiển thị. */
const MAX_GRAMS_TEXT = new Intl.NumberFormat('vi-VN').format(MAX_GRAMS);
const MIN_COUNT = NUTRITION_CONFIG.PORTION_MIN_COUNT;
const MAX_COUNT = NUTRITION_CONFIG.PORTION_MAX_COUNT;

/**
 * Body khẩu phần gửi lên Core: đúng 1 trong 3 dạng, không trường thừa (Core trả 400 nếu có).
 */
export const portionRequestSchema = z.discriminatedUnion('unit', [
  z
    .object({
      unit: z.literal('grams'),
      amount: z
        .number({ invalid_type_error: 'Số gram phải là một số.' })
        .finite('Số gram phải là một số.')
        .gt(0, 'Số gram phải lớn hơn 0.')
        .lte(MAX_GRAMS, `Số gram tối đa là ${MAX_GRAMS_TEXT}.`),
    })
    .strict(),
  z
    .object({
      unit: z.literal('size'),
      size: z.enum(['S', 'M', 'L'], {
        errorMap: () => ({ message: 'Hãy chọn cỡ S, M hoặc L.' }),
      }),
    })
    .strict(),
  z
    .object({
      unit: z.literal('count'),
      amount: z
        .number({ invalid_type_error: 'Số phần phải là một số nguyên.' })
        .int('Số phần phải là một số nguyên.')
        .gte(MIN_COUNT, `Số phần tối thiểu là ${MIN_COUNT}.`)
        .lte(MAX_COUNT, `Số phần tối đa là ${MAX_COUNT}.`),
    })
    .strict(),
]);

/** Giá trị thô của form khẩu phần (chuỗi người dùng nhập). */
export interface PortionFormValues {
  unit: NutritionPortionUnit;
  grams: string;
  size: NutritionPortionSize | '';
  count: string;
}

export type PortionFormResult =
  { ok: true; request: NutritionPortionRequest } | { ok: false; message: string };

export type VietnameseDecimalResult =
  { ok: true; value: number } | { ok: false; reason: 'invalid' | 'ambiguous' };

const PLAIN_INTEGER = /^\d+$/;
const DECIMAL_COMMA = /^\d+,\d+$/;
/** "1.500", "12.500,5": dấu chấm ngăn cách hàng nghìn, nhóm đầu không bắt đầu bằng 0. */
const GROUPED_THOUSANDS = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;
/** "1,500": kiểu Việt Nam là 1,5; kiểu Anh là 1500. */
const COMMA_THREE_DECIMALS = /^[1-9]\d{0,2},\d{3}$/;
/** "350.5", "1.5", "0.500": kiểu Anh là số thập phân, không phải nhóm hàng nghìn hợp lệ. */
const DOT_DECIMAL = /^\d+\.\d+$/;

/**
 * Đọc số người dùng nhập theo đúng quy ước số hiển thị trong giao diện (vi-VN):
 * dấu phẩy là phần thập phân ("350,5"), dấu chấm ngăn cách hàng nghìn ("1.500" = 1500).
 * Chuỗi có thể hiểu theo hai cách ("1,500", "350.5") bị từ chối để người dùng nhập lại,
 * không bao giờ đoán (tránh gửi 1,5 g khi người dùng muốn 1500 g).
 */
export function parseVietnameseDecimal(text: string): VietnameseDecimalResult {
  const value = text.trim();
  if (PLAIN_INTEGER.test(value)) return { ok: true, value: Number(value) };
  if (GROUPED_THOUSANDS.test(value)) {
    return { ok: true, value: Number(value.replace(/\./g, '').replace(',', '.')) };
  }
  if (COMMA_THREE_DECIMALS.test(value) || DOT_DECIMAL.test(value)) {
    return { ok: false, reason: 'ambiguous' };
  }
  if (DECIMAL_COMMA.test(value)) return { ok: true, value: Number(value.replace(',', '.')) };
  return { ok: false, reason: 'invalid' };
}

export const GRAMS_INPUT_INVALID_MESSAGE = 'Hãy nhập số gram (ví dụ 350 hoặc 350,5).';
export const GRAMS_INPUT_AMBIGUOUS_MESSAGE =
  'Số này có thể hiểu theo hai cách. Dùng dấu phẩy cho phần thập phân (350,5) và dấu chấm (hoặc không dấu) cho hàng nghìn (1.500 hoặc 1500).';

/** Chuyển form thành body hợp lệ. Sai thì trả thông báo tiếng Việt, không gửi request. */
export function buildPortionRequest(values: PortionFormValues): PortionFormResult {
  let candidate: unknown;
  if (values.unit === 'grams') {
    const parsed = parseVietnameseDecimal(values.grams);
    if (!parsed.ok) {
      return {
        ok: false,
        message:
          parsed.reason === 'ambiguous'
            ? GRAMS_INPUT_AMBIGUOUS_MESSAGE
            : GRAMS_INPUT_INVALID_MESSAGE,
      };
    }
    candidate = { unit: 'grams', amount: parsed.value };
  } else if (values.unit === 'size') {
    if (values.size === '') return { ok: false, message: 'Hãy chọn cỡ S, M hoặc L.' };
    candidate = { unit: 'size', size: values.size };
  } else {
    const text = values.count.trim();
    if (!/^\d+$/.test(text)) return { ok: false, message: 'Số phần phải là một số nguyên.' };
    candidate = { unit: 'count', amount: Number(text) };
  }
  const parsed = portionRequestSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Khẩu phần không hợp lệ.' };
  }
  return { ok: true, request: parsed.data };
}

export type NutritionDataQuality = z.infer<typeof dataQualitySchema>;
export type NutritionMatchQuality = z.infer<typeof matchQualitySchema>;
export type NutritionPortionUnit = z.infer<typeof portionUnitSchema>;
export type NutritionPortionSize = z.infer<typeof portionSizeSchema>;
export type NutrientValues = z.infer<typeof nutrientValuesSchema>;
export type NutritionSourceCitation = z.infer<typeof sourceCitationSchema>;
export type NutritionIngredientContribution = z.infer<typeof contributionSchema>;
export type NutritionDishReference = z.infer<typeof dishReferenceSchema>;
export type NutritionDishNutrition = z.infer<typeof dishNutritionSchema>;
export type NutritionDishResponse = z.infer<typeof dishResponseSchema>;
export type NutritionDishSummary = z.infer<typeof dishSummarySchema>;
export type NutritionDishListResponse = z.infer<typeof dishListResponseSchema>;
export type NutritionPortionResult = z.infer<typeof portionResultSchema>;
export type NutritionPortionResponse = z.infer<typeof portionResponseSchema>;
export type NutritionIngredientLookup = z.infer<typeof ingredientLookupSchema>;
export type NutritionIngredientResponse = z.infer<typeof ingredientResponseSchema>;
export type NutritionPortionRequest = z.infer<typeof portionRequestSchema>;
