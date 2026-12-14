import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_PROFILE,
  EMA_PROFILE,
  SEEDED_PROFILE,
} from '../../api/__tests__/fixtures/tasteDnaPayloads';
import { TASTE_LIST_LIMITS } from '../../constants/taste-dna';
import { tasteDnaProfileSchema } from '../../validation/schemas/tasteDna.schema';
import {
  addTasteItem,
  buildTasteDnaUpdatePayload,
  buildTasteQuizPayload,
  hasTasteDnaChanges,
  initialQuizAnswers,
  isUntouchedTasteProfile,
  normalizeTasteList,
  profileToForm,
  toggleTasteItem,
  toPercent,
} from '../tasteDnaForm';

const seeded = tasteDnaProfileSchema.parse(SEEDED_PROFILE);
const ema = tasteDnaProfileSchema.parse(EMA_PROFILE);
const fresh = tasteDnaProfileSchema.parse(DEFAULT_PROFILE);

describe('buildTasteDnaUpdatePayload', () => {
  it('không đổi gì → payload rỗng (kể cả hồ sơ EMA nhiều chữ số thập phân)', () => {
    assert.deepEqual(buildTasteDnaUpdatePayload(ema, profileToForm(ema)), {});
    assert.equal(hasTasteDnaChanges(ema, profileToForm(ema)), false);
  });

  it('chỉ gửi trường đã đổi; số làm tròn 2 chữ số; không gửi lại số EMA chưa chạm tới', () => {
    const form = profileToForm(ema);
    form.scores.sour = 0.873;
    const payload = buildTasteDnaUpdatePayload(ema, form);
    assert.deepEqual(payload, { sour: 0.87 });
    assert.equal('spicy' in payload, false, 'spicy 0.53875 không bị gửi thành 0.54');
  });

  it('danh sách: so sau chuẩn hoá, gửi bản đã chuẩn hoá', () => {
    const form = profileToForm(seeded);
    form.favoriteCuisines = [...form.favoriteCuisines, '  Phở  ', 'phở'];
    assert.deepEqual(buildTasteDnaUpdatePayload(seeded, form), {
      favoriteCuisines: ['Món Chay', 'Thanh Đạm', 'Tráng Miệng', 'Phở'],
    });
    const cleared = profileToForm(seeded);
    cleared.dietaryRestrictions = [];
    assert.deepEqual(buildTasteDnaUpdatePayload(seeded, cleared), { dietaryRestrictions: [] });
  });

  it('ngân sách: chỉ 3 giá trị BE hỗ trợ; giá trị cũ lạ thì không tự gửi', () => {
    const odd = tasteDnaProfileSchema.parse({ ...SEEDED_PROFILE, budgetPreference: 'cheap' });
    const form = profileToForm(odd);
    assert.equal(form.budgetPreference, null);
    assert.deepEqual(buildTasteDnaUpdatePayload(odd, form), {});
    form.budgetPreference = 'medium';
    assert.deepEqual(buildTasteDnaUpdatePayload(odd, form), { budgetPreference: 'medium' });
  });
});

describe('danh sách khẩu vị', () => {
  it('normalizeTasteList bỏ rỗng, gộp khoảng trắng, bỏ trùng không phân biệt hoa thường', () => {
    assert.deepEqual(normalizeTasteList([' Tôm ', 'tôm', '', '  ', 'Hành  lá']), ['Tôm', 'Hành lá']);
  });

  it('addTasteItem kiểm rỗng, quá dài, trùng, quá nhiều mục', () => {
    assert.equal(addTasteItem([], '   ').ok, false);
    assert.equal(addTasteItem([], 'x'.repeat(TASTE_LIST_LIMITS.MAX_ITEM_LENGTH + 1)).ok, false);
    assert.equal(addTasteItem(['Tôm'], ' tôm ').ok, false);
    const full = Array.from({ length: TASTE_LIST_LIMITS.MAX_ITEMS }, (_, i) => `m${i}`);
    const tooMany = addTasteItem(full, 'mới');
    assert.equal(tooMany.ok, false);
    assert.deepEqual(addTasteItem(['Tôm'], ' Cua '), { ok: true, list: ['Tôm', 'Cua'] });
  });

  it('toggleTasteItem bật/tắt chip, bỏ chọn không phân biệt hoa thường', () => {
    assert.deepEqual(toggleTasteItem(['Không cay'], 'Dị ứng hải sản'), ['Không cay', 'Dị ứng hải sản']);
    assert.deepEqual(toggleTasteItem(['không cay'], 'Không cay'), []);
  });
});

describe('trạng thái hồ sơ', () => {
  it('hồ sơ mặc định vừa tạo = "chưa thiết lập"; hồ sơ seed/EMA thì không', () => {
    assert.equal(isUntouchedTasteProfile(fresh), true);
    assert.equal(isUntouchedTasteProfile(seeded), false, 'seed có interactionCount 5');
    assert.equal(isUntouchedTasteProfile(ema), false);
    assert.equal(
      isUntouchedTasteProfile({ ...fresh, updatedAt: '2026-12-14T01:05:00.000Z' }),
      false,
      'đã PATCH',
    );
    const { createdAt: _c, updatedAt: _u, ...noTimes } = fresh;
    assert.equal(isUntouchedTasteProfile(noTimes), false, 'thiếu timestamps thì không đoán');
  });

  it('toPercent chỉ đổi số BE trả về', () => {
    assert.equal(toPercent(0.85), 85);
    assert.equal(toPercent(0.53875), 54);
    assert.equal(toPercent(0.3), 30);
  });
});

describe('quiz', () => {
  it('điền sẵn ẩm thực, chế độ ăn, ngân sách hiện có; chưa trả lời đủ 3 câu thì không tạo payload', () => {
    const answers = initialQuizAnswers(seeded);
    assert.deepEqual(answers.cuisines, ['Món Chay', 'Thanh Đạm', 'Tráng Miệng']);
    assert.deepEqual(answers.dietary, ['vegetarian']);
    assert.equal(answers.budget, 'budget');
    assert.equal(buildTasteQuizPayload(answers), null);
    assert.equal(buildTasteQuizPayload({ ...answers, spicyLevel: 'mild', sweetTooth: 'high' }), null);
  });

  it('đủ 3 câu → payload đúng TasteQuizDto; không có ngân sách hợp lệ thì bỏ trường budget', () => {
    const answers = { ...initialQuizAnswers(seeded), spicyLevel: 'mild', sweetTooth: 'high', savoryPreference: 'rich_umami' } as const;
    assert.deepEqual(buildTasteQuizPayload({ ...answers, cuisines: [...answers.cuisines], dietary: [...answers.dietary] }), {
      spicyLevel: 'mild',
      sweetTooth: 'high',
      savoryPreference: 'rich_umami',
      cuisines: ['Món Chay', 'Thanh Đạm', 'Tráng Miệng'],
      dietary: ['vegetarian'],
      budget: 'budget',
    });
    const noBudget = buildTasteQuizPayload({ ...answers, cuisines: [], dietary: [], budget: null });
    assert.equal(noBudget && 'budget' in noBudget, false);
  });
});
