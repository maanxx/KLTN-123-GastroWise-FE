import {
  TASTE_BUDGET_OPTIONS,
  TASTE_DIMENSIONS,
  TASTE_LIST_LIMITS,
  type TasteBudgetPreference,
  type TasteDimensionKey,
  type TasteQuizSavoryPreference,
  type TasteQuizSpicyLevel,
  type TasteQuizSweetTooth,
} from '@/lib/constants/taste-dna';
import type {
  TasteDnaProfile,
  TasteDnaUpdatePayload,
  TasteQuizPayload,
} from '@/lib/validation/schemas/tasteDna.schema';

/**
 * Logic thuần (không React) cho trang Thiết lập khẩu vị: đổi hồ sơ BE ↔ form, tạo payload PATCH
 * CHỈ gồm trường đã đổi, chuẩn hoá danh sách, tạo payload quiz.
 *
 * Vì sao chỉ gửi trường đã đổi: BE cập nhật vector bằng EMA nên số có nhiều chữ số thập phân.
 * Gửi lại cả 6 số đã làm tròn sẽ âm thầm làm lệch hồ sơ dù người dùng không chạm vào.
 */

export type TasteScores = Record<TasteDimensionKey, number>;

export interface TasteDnaFormState {
  scores: TasteScores;
  favoriteCuisines: string[];
  dietaryRestrictions: string[];
  dislikedIngredients: string[];
  /** `null` khi giá trị trên BE không thuộc 3 lựa chọn hợp lệ (dữ liệu cũ). */
  budgetPreference: TasteBudgetPreference | null;
}

export type TasteListField = 'favoriteCuisines' | 'dietaryRestrictions' | 'dislikedIngredients';

const BUDGET_VALUES: readonly string[] = TASTE_BUDGET_OPTIONS.map((o) => o.value);

export function roundScore(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
}

export function isTasteBudget(value: unknown): value is TasteBudgetPreference {
  return typeof value === 'string' && BUDGET_VALUES.includes(value);
}

/** Bỏ khoảng trắng thừa; chuỗi rỗng → null. */
export function normalizeTasteItem(raw: string): string | null {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned : null;
}

/** Chuẩn hoá cả danh sách: bỏ rỗng, bỏ trùng (không phân biệt hoa thường), giữ thứ tự. */
export function normalizeTasteList(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of list) {
    const item = normalizeTasteItem(raw);
    if (!item) continue;
    const key = item.toLocaleLowerCase('vi');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export function listIncludes(list: readonly string[], item: string): boolean {
  const key = item.toLocaleLowerCase('vi');
  return list.some((x) => x.toLocaleLowerCase('vi') === key);
}

export type AddTasteItemResult =
  | { ok: true; list: string[] }
  | { ok: false; reason: 'empty' | 'too_long' | 'duplicate' | 'too_many'; message: string };

export function addTasteItem(list: readonly string[], raw: string): AddTasteItemResult {
  const item = normalizeTasteItem(raw);
  if (!item) return { ok: false, reason: 'empty', message: 'Vui lòng nhập nội dung.' };
  if (item.length > TASTE_LIST_LIMITS.MAX_ITEM_LENGTH) {
    return {
      ok: false,
      reason: 'too_long',
      message: `Tối đa ${TASTE_LIST_LIMITS.MAX_ITEM_LENGTH} ký tự mỗi mục.`,
    };
  }
  if (listIncludes(list, item)) {
    return { ok: false, reason: 'duplicate', message: 'Mục này đã có trong danh sách.' };
  }
  if (list.length >= TASTE_LIST_LIMITS.MAX_ITEMS) {
    return {
      ok: false,
      reason: 'too_many',
      message: `Tối đa ${TASTE_LIST_LIMITS.MAX_ITEMS} mục.`,
    };
  }
  return { ok: true, list: [...list, item] };
}

/** Bật/tắt một lựa chọn có sẵn (chip). Bỏ chọn không phân biệt hoa thường. */
export function toggleTasteItem(list: readonly string[], item: string): string[] {
  if (listIncludes(list, item)) {
    const key = item.toLocaleLowerCase('vi');
    return list.filter((x) => x.toLocaleLowerCase('vi') !== key);
  }
  const added = addTasteItem(list, item);
  return added.ok ? added.list : [...list];
}

export function removeTasteItem(list: readonly string[], item: string): string[] {
  return list.filter((x) => x !== item);
}

export function profileToForm(profile: TasteDnaProfile): TasteDnaFormState {
  const scores = {} as TasteScores;
  for (const { key } of TASTE_DIMENSIONS) scores[key] = roundScore(profile[key]);
  return {
    scores,
    favoriteCuisines: normalizeTasteList(profile.favoriteCuisines),
    dietaryRestrictions: normalizeTasteList(profile.dietaryRestrictions),
    dislikedIngredients: normalizeTasteList(profile.dislikedIngredients),
    budgetPreference: isTasteBudget(profile.budgetPreference) ? profile.budgetPreference : null,
  };
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/**
 * Payload `PATCH /taste-dna/me` chỉ gồm trường khác với hồ sơ hiện tại trên BE.
 * - Số: so ở mức 2 chữ số thập phân (độ chính xác của thanh trượt), gửi số đã làm tròn.
 * - Danh sách: so sau khi chuẩn hoá; gửi bản đã chuẩn hoá.
 * - Ngân sách: chỉ gửi khi là 1 trong 3 giá trị hợp lệ và khác hiện tại.
 */
export function buildTasteDnaUpdatePayload(
  profile: TasteDnaProfile,
  form: TasteDnaFormState,
): TasteDnaUpdatePayload {
  const payload: TasteDnaUpdatePayload = {};
  for (const { key } of TASTE_DIMENSIONS) {
    const next = roundScore(form.scores[key]);
    if (next !== roundScore(profile[key])) payload[key] = next;
  }
  const lists: TasteListField[] = ['favoriteCuisines', 'dietaryRestrictions', 'dislikedIngredients'];
  for (const field of lists) {
    const next = normalizeTasteList(form[field]);
    if (!sameList(next, normalizeTasteList(profile[field]))) payload[field] = next;
  }
  if (form.budgetPreference !== null && form.budgetPreference !== profile.budgetPreference) {
    payload.budgetPreference = form.budgetPreference;
  }
  return payload;
}

export function hasTasteDnaChanges(profile: TasteDnaProfile, form: TasteDnaFormState): boolean {
  return Object.keys(buildTasteDnaUpdatePayload(profile, form)).length > 0;
}

/**
 * Hồ sơ do `GET /taste-dna/me` vừa tự tạo (người dùng chưa từng thiết lập): chưa bị sửa kể từ
 * khi tạo (`createdAt === updatedAt`) và chưa có lượt tương tác nào. Hồ sơ demo seed có
 * `interactionCount > 0`, nên không bị coi là "chưa thiết lập".
 */
export function isUntouchedTasteProfile(profile: TasteDnaProfile): boolean {
  return (
    typeof profile.createdAt === 'string' &&
    profile.createdAt === profile.updatedAt &&
    profile.interactionCount === 0
  );
}

/** Phần trăm hiển thị cho một giá trị 0–1 do BE trả về (không tự tạo số). */
export function toPercent(value: number): number {
  return Math.round(roundScore(value) * 100);
}

export interface TasteQuizAnswers {
  spicyLevel: TasteQuizSpicyLevel | null;
  sweetTooth: TasteQuizSweetTooth | null;
  savoryPreference: TasteQuizSavoryPreference | null;
  cuisines: string[];
  dietary: string[];
  budget: TasteBudgetPreference | null;
}

/** Đáp án ban đầu của quiz: lấy ẩm thực, chế độ ăn, ngân sách đang có để quiz không xoá nhầm. */
export function initialQuizAnswers(profile: TasteDnaProfile): TasteQuizAnswers {
  const form = profileToForm(profile);
  return {
    spicyLevel: null,
    sweetTooth: null,
    savoryPreference: null,
    cuisines: form.favoriteCuisines,
    dietary: form.dietaryRestrictions,
    budget: form.budgetPreference,
  };
}

/** `null` khi chưa trả lời đủ 3 câu bắt buộc. */
export function buildTasteQuizPayload(answers: TasteQuizAnswers): TasteQuizPayload | null {
  if (!answers.spicyLevel || !answers.sweetTooth || !answers.savoryPreference) return null;
  const payload: TasteQuizPayload = {
    spicyLevel: answers.spicyLevel,
    sweetTooth: answers.sweetTooth,
    savoryPreference: answers.savoryPreference,
    cuisines: normalizeTasteList(answers.cuisines),
    dietary: normalizeTasteList(answers.dietary),
  };
  if (answers.budget !== null) payload.budget = answers.budget;
  return payload;
}
