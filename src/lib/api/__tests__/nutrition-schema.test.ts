import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DISH_BOT_CHIEN,
  DISH_BOT_CHIEN_WITH_REFERENCE,
  DISH_LIST,
  DISH_PHO_BO,
  DISH_PHO_BO_WITH_REFERENCE,
  INGREDIENT_COOKING_OIL,
  INGREDIENT_ONION_RAW,
  PORTION_PHO_BO_GRAMS,
  SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN,
  SYNTHETIC_OFFICIAL_PORTION_COUNT,
  SYNTHETIC_OFFICIAL_PORTION_GRAMS,
  SYNTHETIC_OFFICIAL_PORTION_SIZE_M,
  SYNTHETIC_OFFICIAL_PORTION_SIZE_S,
} from './fixtures/nutritionPayloads';
import {
  buildPortionRequest,
  dishListResponseSchema,
  GRAMS_INPUT_AMBIGUOUS_MESSAGE,
  GRAMS_INPUT_INVALID_MESSAGE,
  parseVietnameseDecimal,
  dishResponseSchema,
  ingredientResponseSchema,
  portionRequestSchema,
  portionResponseSchema,
} from '../../validation/schemas/nutrition.schema';

/** Bản sao sâu có thể sửa, để tạo các biến thể sai contract. */
function mutable(value: unknown): any {
  return JSON.parse(JSON.stringify(value));
}

describe('dishListResponseSchema', () => {
  it('chấp nhận danh sách thật: 5 món, không món nào chính thức', () => {
    const parsed = dishListResponseSchema.parse(DISH_LIST);
    assert.equal(parsed.dishes.length, 5);
    assert.ok(parsed.dishes.every((dish) => dish.official === false));
    assert.equal(parsed.recipe_provenance_blockers.length, 1);
  });

  it('từ chối official không khớp data_quality', () => {
    const body = mutable(DISH_LIST);
    body.dishes[0].official = true;
    assert.equal(dishListResponseSchema.safeParse(body).success, false);
  });

  it('từ chối data_quality lạ, kể cả nhãn "available"', () => {
    const body = mutable(DISH_LIST);
    body.dishes[0].data_quality = 'available';
    assert.equal(dishListResponseSchema.safeParse(body).success, false);
  });

  it('từ chối thiếu recipe_provenance_blockers, trùng dish_key, body không phải object', () => {
    const missing = mutable(DISH_LIST);
    delete missing.recipe_provenance_blockers;
    assert.equal(dishListResponseSchema.safeParse(missing).success, false);

    const duplicated = mutable(DISH_LIST);
    duplicated.dishes[1].dish_key = duplicated.dishes[0].dish_key;
    assert.equal(dishListResponseSchema.safeParse(duplicated).success, false);

    assert.equal(dishListResponseSchema.safeParse('<html>Not Found</html>').success, false);
    assert.equal(dishListResponseSchema.safeParse(null).success, false);
  });
});

describe('dishResponseSchema', () => {
  it('chấp nhận món thật bị chặn: không có số chính thức, giữ blockers', () => {
    const parsed = dishResponseSchema.parse(DISH_PHO_BO);
    assert.equal(parsed.official, false);
    assert.equal(parsed.nutrition.per_100g, null);
    assert.equal(parsed.nutrition.per_serving, null);
    assert.equal(parsed.nutrition.blockers.length, 4);
    assert.equal(parsed.reference_values_included, false);
    assert.equal(parsed.reference_notice, null);
    assert.equal(parsed.nutrition.references[0].per_100g, null);
  });

  it('chấp nhận tham chiếu FNDDS khi đã yêu cầu, kèm reference_notice', () => {
    const parsed = dishResponseSchema.parse(DISH_PHO_BO_WITH_REFERENCE);
    assert.equal(parsed.official, false);
    assert.equal(parsed.reference_values_included, true);
    assert.ok(parsed.reference_notice?.startsWith('Reference data only'));
    assert.equal(parsed.nutrition.references[0].per_100g?.energy_kcal, 77);
    // Tham chiếu không bao giờ nằm ở trường chính thức.
    assert.equal(parsed.nutrition.per_100g, null);
  });

  it('chấp nhận món no_data không có tham chiếu (kể cả khi đã yêu cầu)', () => {
    assert.equal(dishResponseSchema.parse(DISH_BOT_CHIEN).nutrition.references.length, 0);
    const withReference = dishResponseSchema.parse(DISH_BOT_CHIEN_WITH_REFERENCE);
    assert.equal(withReference.reference_values_included, false);
    assert.equal(withReference.reference_notice, null);
  });

  it('chấp nhận món chính thức (giả lập) và giữ 0 thật là 0', () => {
    const parsed = dishResponseSchema.parse(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    assert.equal(parsed.official, true);
    assert.equal(parsed.nutrition.per_100g?.energy_kcal, 237.5);
    const water = parsed.nutrition.contributions.find((line) => line.ingredient_id === 'water');
    assert.equal(water?.nutrients.energy_kcal, 0);
  });

  it('từ chối món không chính thức mang số chính thức', () => {
    const body = mutable(DISH_PHO_BO);
    body.nutrition.per_100g = { energy_kcal: 77, protein_g: 5.81, carbs_g: 5.6, fat_g: 3.33 };
    assert.equal(dishResponseSchema.safeParse(body).success, false);

    const withGrams = mutable(DISH_PHO_BO);
    withGrams.nutrition.serving_grams = 500;
    assert.equal(dishResponseSchema.safeParse(withGrams).success, false);
  });

  it('từ chối official=true khi data_quality không phải recipe_derived', () => {
    const body = mutable(DISH_PHO_BO);
    body.official = true;
    assert.equal(dishResponseSchema.safeParse(body).success, false);
  });

  it('từ chối món chính thức thiếu số hoặc còn blockers', () => {
    const missing = mutable(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    missing.nutrition.per_100g = null;
    assert.equal(dishResponseSchema.safeParse(missing).success, false);

    const blocked = mutable(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    blocked.nutrition.blockers = ['team recipe not weighed'];
    assert.equal(dishResponseSchema.safeParse(blocked).success, false);
  });

  it('từ chối số tham chiếu thiếu reference_notice', () => {
    const body = mutable(DISH_PHO_BO_WITH_REFERENCE);
    body.reference_notice = null;
    assert.equal(dishResponseSchema.safeParse(body).success, false);
    body.reference_notice = '   ';
    assert.equal(dishResponseSchema.safeParse(body).success, false);
  });

  it('từ chối số tham chiếu xuất hiện khi chưa yêu cầu', () => {
    const body = mutable(DISH_PHO_BO_WITH_REFERENCE);
    body.reference_values_included = false;
    body.reference_notice = null;
    assert.equal(dishResponseSchema.safeParse(body).success, false);
  });

  it('chỉ số phải là số ≥ 0 hoặc null: không nhận chuỗi, số âm, thiếu trường', () => {
    const asString = mutable(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    asString.nutrition.per_100g.energy_kcal = '237.5';
    assert.equal(dishResponseSchema.safeParse(asString).success, false);

    const negative = mutable(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    negative.nutrition.per_100g.fat_g = -1;
    assert.equal(dishResponseSchema.safeParse(negative).success, false);

    const missingKey = mutable(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    delete missingKey.nutrition.per_100g.protein_g;
    assert.equal(dishResponseSchema.safeParse(missingKey).success, false);
  });

  it('null trong món chính thức vẫn là null, không thành 0', () => {
    const body = mutable(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    body.nutrition.per_100g.fat_g = null;
    const parsed = dishResponseSchema.parse(body);
    assert.equal(parsed.nutrition.per_100g?.fat_g, null);
  });

  it('từ chối thiếu official, found=false, dish_key sai định dạng', () => {
    const noOfficial = mutable(DISH_PHO_BO);
    delete noOfficial.official;
    assert.equal(dishResponseSchema.safeParse(noOfficial).success, false);

    const notFound = mutable(DISH_PHO_BO);
    notFound.nutrition.found = false;
    assert.equal(dishResponseSchema.safeParse(notFound).success, false);

    const badKey = mutable(DISH_PHO_BO);
    badKey.nutrition.dish_key = 'Pho Bo';
    assert.equal(dishResponseSchema.safeParse(badKey).success, false);
  });
});

describe('portionResponseSchema', () => {
  it('món không chính thức: nutrients null + reason', () => {
    const parsed = portionResponseSchema.parse(PORTION_PHO_BO_GRAMS);
    assert.equal(parsed.official, false);
    assert.equal(parsed.portion.nutrients, null);
    assert.equal(parsed.portion.reason, 'dish is reference_proxy: no official numbers');
  });

  it('món chính thức (giả lập): gram, cỡ M có số; cỡ S, số phần không có số', () => {
    assert.equal(portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_GRAMS).portion.grams, 150);
    assert.equal(portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_SIZE_M).portion.grams, 300);
    assert.equal(
      portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_SIZE_S).portion.nutrients,
      null,
    );
    assert.equal(
      portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_COUNT).portion.nutrients,
      null,
    );
  });

  it('từ chối số khẩu phần cho món không chính thức', () => {
    const body = mutable(PORTION_PHO_BO_GRAMS);
    body.portion.nutrients = { energy_kcal: 269.5, protein_g: 20.3, carbs_g: 19.6, fat_g: 11.7 };
    body.portion.grams = 350;
    assert.equal(portionResponseSchema.safeParse(body).success, false);
  });

  it('từ chối portion của món khác và có số mà thiếu gram', () => {
    const otherDish = mutable(PORTION_PHO_BO_GRAMS);
    otherDish.portion.dish_key = 'goi_cuon';
    assert.equal(portionResponseSchema.safeParse(otherDish).success, false);

    const noGrams = mutable(SYNTHETIC_OFFICIAL_PORTION_GRAMS);
    noGrams.portion.grams = null;
    assert.equal(portionResponseSchema.safeParse(noGrams).success, false);
  });
});

describe('ingredientResponseSchema', () => {
  it('nguyên liệu official có số; proxy không có số', () => {
    const onion = ingredientResponseSchema.parse(INGREDIENT_ONION_RAW);
    assert.equal(onion.official, true);
    assert.equal(onion.ingredient.per_100g.energy_kcal, 40);

    const oil = ingredientResponseSchema.parse(INGREDIENT_COOKING_OIL);
    assert.equal(oil.official, false);
    assert.deepEqual(Object.values(oil.ingredient.per_100g), [null, null, null, null]);
  });

  it('từ chối nguyên liệu không chính thức mang số, hoặc official sai', () => {
    const leaking = mutable(INGREDIENT_COOKING_OIL);
    leaking.ingredient.per_100g.fat_g = 100;
    assert.equal(ingredientResponseSchema.safeParse(leaking).success, false);

    const wrongFlag = mutable(INGREDIENT_COOKING_OIL);
    wrongFlag.official = true;
    assert.equal(ingredientResponseSchema.safeParse(wrongFlag).success, false);
  });
});

describe('portionRequestSchema / buildPortionRequest', () => {
  const base = { unit: 'grams' as const, grams: '', size: '' as const, count: '' };

  it('gram hợp lệ, chấp nhận dấu phẩy thập phân', () => {
    assert.deepEqual(buildPortionRequest({ ...base, grams: '350' }), {
      ok: true,
      request: { unit: 'grams', amount: 350 },
    });
    assert.deepEqual(buildPortionRequest({ ...base, grams: '350,5' }), {
      ok: true,
      request: { unit: 'grams', amount: 350.5 },
    });
  });

  it('gram ngoài giới hạn hoặc không phải số', () => {
    for (const grams of ['', 'abc', '-5', '0', '5000.5', '1e3']) {
      const result = buildPortionRequest({ ...base, grams });
      assert.equal(result.ok, false, grams);
    }
    assert.equal(buildPortionRequest({ ...base, grams: '5000' }).ok, true);
  });

  it('R2: dấu chấm ngăn cách hàng nghìn kiểu Việt Nam, "1.500" là 1500 g (không phải 1,5 g)', () => {
    const cases: Array<[string, number]> = [
      ['1.500', 1500],
      ['  1.500  ', 1500],
      ['5.000', 5000],
      ['1.500,5', 1500.5],
      ['1500', 1500],
      ['1,5', 1.5],
      ['0,5', 0.5],
      ['0,250', 0.25],
      ['350,25', 350.25],
    ];
    for (const [grams, amount] of cases) {
      assert.deepEqual(
        buildPortionRequest({ ...base, grams }),
        { ok: true, request: { unit: 'grams', amount } },
        grams,
      );
    }
  });

  it('R2: chuỗi có thể hiểu theo hai cách bị từ chối kèm hướng dẫn, không đoán', () => {
    for (const grams of ['1,500', '350.5', '1.5', '0.500', '1.50', '5000.5', '1.5000', '01.500']) {
      assert.deepEqual(
        buildPortionRequest({ ...base, grams }),
        { ok: false, message: GRAMS_INPUT_AMBIGUOUS_MESSAGE },
        grams,
      );
    }
  });

  it('R2: định dạng sai hoặc vượt giới hạn sau khi đọc đúng kiểu Việt Nam', () => {
    for (const grams of ['1.50.0', '1..500', '1.500.', ',5', '1,5,0', '1 500', '1e3', '-5']) {
      assert.deepEqual(
        buildPortionRequest({ ...base, grams }),
        { ok: false, message: GRAMS_INPUT_INVALID_MESSAGE },
        grams,
      );
    }
    assert.deepEqual(buildPortionRequest({ ...base, grams: '5.000,5' }), {
      ok: false,
      message: 'Số gram tối đa là 5.000.',
    });
    assert.deepEqual(buildPortionRequest({ ...base, grams: '50.000' }), {
      ok: false,
      message: 'Số gram tối đa là 5.000.',
    });
    assert.equal(buildPortionRequest({ ...base, grams: '0,0' }).ok, false);
  });

  it('R2: parseVietnameseDecimal trả lý do rõ ràng', () => {
    assert.deepEqual(parseVietnameseDecimal('12.345,678'), { ok: true, value: 12345.678 });
    assert.deepEqual(parseVietnameseDecimal('1,500'), { ok: false, reason: 'ambiguous' });
    assert.deepEqual(parseVietnameseDecimal('abc'), { ok: false, reason: 'invalid' });
    assert.deepEqual(parseVietnameseDecimal(''), { ok: false, reason: 'invalid' });
  });

  it('cỡ: bắt buộc chọn S/M/L', () => {
    assert.equal(buildPortionRequest({ ...base, unit: 'size' }).ok, false);
    assert.deepEqual(buildPortionRequest({ ...base, unit: 'size', size: 'M' }), {
      ok: true,
      request: { unit: 'size', size: 'M' },
    });
  });

  it('số phần: số nguyên 1..50', () => {
    for (const count of ['0', '51', '1.5', 'hai', '']) {
      assert.equal(buildPortionRequest({ ...base, unit: 'count', count }).ok, false, count);
    }
    assert.deepEqual(buildPortionRequest({ ...base, unit: 'count', count: '2' }), {
      ok: true,
      request: { unit: 'count', amount: 2 },
    });
  });

  it('schema từ chối trường thừa và kết hợp sai', () => {
    assert.equal(
      portionRequestSchema.safeParse({ unit: 'grams', amount: 100, official: true }).success,
      false,
    );
    assert.equal(
      portionRequestSchema.safeParse({ unit: 'size', size: 'M', amount: 1 }).success,
      false,
    );
    assert.equal(portionRequestSchema.safeParse({ unit: 'grams', amount: '100' }).success, false);
    assert.equal(portionRequestSchema.safeParse({ unit: 'cup', amount: 1 }).success, false);
  });
});
