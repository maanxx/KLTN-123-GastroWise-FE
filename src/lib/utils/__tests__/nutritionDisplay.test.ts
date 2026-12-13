import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DISH_BOT_CHIEN,
  DISH_PHO_BO,
  SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN,
} from '../../api/__tests__/fixtures/nutritionPayloads';
import { dishResponseSchema } from '../../validation/schemas/nutrition.schema';
import {
  formatGrams,
  formatNutrientValue,
  getMentionedIngredients,
  NOT_AVAILABLE_TEXT,
  safeExternalUrl,
  toContributionRows,
  translateNutritionText,
} from '../nutritionDisplay';
import { buildPathWithDishKey, readDishKeyFromSearch } from '../nutritionUrl';

describe('formatNutrientValue', () => {
  it('null → "Chưa có", không bao giờ là 0', () => {
    assert.equal(formatNutrientValue(null, 'kcal'), NOT_AVAILABLE_TEXT);
    assert.equal(formatNutrientValue(null, 'g'), 'Chưa có');
    assert.equal(formatGrams(null), 'Chưa có');
  });

  it('0 thật vẫn hiển thị là 0; số theo kiểu Việt Nam, giữ tối đa 3 chữ số thập phân', () => {
    assert.equal(formatNutrientValue(0, 'kcal'), '0 kcal');
    assert.equal(formatNutrientValue(40.25, 'g'), '40,25 g');
    assert.equal(formatNutrientValue(60.375, 'g'), '60,375 g');
    assert.equal(formatGrams(5000), '5.000 g');
  });
});

describe('translateNutritionText', () => {
  it('dịch đủ các mẫu blocker/reason của AI', () => {
    const cases: Array<[string, string]> = [
      ['team recipe not weighed', 'Công thức của nhóm chưa được cân định lượng.'],
      [
        'ingredient beef_broth: proxy match (a different food), not eligible for recipe_derived',
        'Nguyên liệu "beef_broth": chỉ đối chiếu được với một thực phẩm khác (proxy), chưa đủ điều kiện để tính dữ liệu chính thức.',
      ],
      [
        'ingredient chili_red_raw: close match without match_note',
        'Nguyên liệu "chili_red_raw": khớp gần đúng nhưng chưa có ghi chú đối chiếu.',
      ],
      [
        'ingredient pate: unmapped (no matching food record)',
        'Nguyên liệu "pate": chưa có bản ghi thực phẩm tương ứng.',
      ],
      [
        'ingredient x_raw: source some_source is not licensed for values',
        'Nguyên liệu "x_raw": nguồn dữ liệu "some_source" chưa có giấy phép dùng số liệu.',
      ],
      [
        'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
        'Định lượng công thức của nhóm chưa được xác minh nguồn gốc và giấy phép sử dụng.',
      ],
      [
        'recipe provenance: source team_weighed_recipes is not in the dataset',
        'Nguồn gốc định lượng công thức chưa có trong bộ dữ liệu.',
      ],
      [
        'dish is reference_proxy: no official numbers',
        'Món ăn chưa có dữ liệu chính thức (chỉ có tham chiếu) nên chưa có số cho khẩu phần.',
      ],
      ['no weighed weight for size S', 'Chưa có khối lượng đã cân cho cỡ S.'],
      [
        'no weighed unit weight for this dish',
        'Chưa có khối lượng đã cân cho mỗi phần của món này.',
      ],
    ];
    for (const [input, expected] of cases) {
      assert.deepEqual(translateNutritionText(input), { text: expected, translated: true }, input);
    }
  });

  it('mẫu lạ: giữ nguyên văn, đánh dấu chưa dịch', () => {
    assert.deepEqual(translateNutritionText('brand new reason from AI'), {
      text: 'brand new reason from AI',
      translated: false,
    });
  });
});

describe('getMentionedIngredients (Q170)', () => {
  it('món bị chặn: chỉ id có trong match_notes và blocker, theo thứ tự, không trùng, ghi "không đầy đủ"', () => {
    const pho = dishResponseSchema.parse(DISH_PHO_BO);
    const result = getMentionedIngredients(pho.nutrition, pho.official);
    assert.equal(result.complete, false);
    assert.deepEqual(result.ids, [
      'banh_pho_cooked',
      'beef_eye_round_raw',
      'beef_brisket_raw',
      'beef_broth',
      'basil_raw',
      'fish_sauce',
      'chili_red_raw',
    ]);
  });

  it('không tự bổ sung nguyên liệu không có trong dữ liệu', () => {
    const botChien = dishResponseSchema.parse(DISH_BOT_CHIEN);
    const result = getMentionedIngredients(botChien.nutrition, botChien.official);
    const allowed = new Set([
      ...Object.keys(botChien.nutrition.match_notes),
      ...botChien.nutrition.blockers
        .map((blocker) => /^ingredient ([a-z0-9_]+):/.exec(blocker)?.[1])
        .filter((id): id is string => Boolean(id)),
    ]);
    assert.ok(result.ids.length > 0);
    assert.ok(result.ids.every((id) => allowed.has(id)));
  });

  it('món chính thức: đủ mọi dòng công thức', () => {
    const official = dishResponseSchema.parse(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    assert.deepEqual(getMentionedIngredients(official.nutrition, official.official), {
      ids: ['rice_flour', 'egg_raw', 'water'],
      complete: true,
    });
  });

  it('R1: món chính thức có nguyên liệu lặp ở nhiều dòng: mỗi nguyên liệu một mục, giữ thứ tự', () => {
    const dish = dishResponseSchema.parse(officialDishWithRepeatedEgg());
    assert.deepEqual(getMentionedIngredients(dish.nutrition, dish.official), {
      ids: ['rice_flour', 'egg_raw', 'water'],
      complete: true,
    });
  });
});

/** Bản sao món chính thức giả lập, thêm dòng công thức thứ hai dùng `egg_raw` ở cuối. */
function officialDishWithRepeatedEgg(): any {
  const copy = JSON.parse(JSON.stringify(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN));
  const egg = copy.nutrition.contributions.find((line: any) => line.ingredient_id === 'egg_raw');
  copy.nutrition.contributions.push({
    ...JSON.parse(JSON.stringify(egg)),
    grams: 20,
    nutrients: { energy_kcal: 30, protein_g: 2.4, carbs_g: 0.2, fat_g: 2 },
  });
  return copy;
}

describe('toContributionRows (R1)', () => {
  it('không lặp: một hàng mỗi dòng, key duy nhất, 1/1', () => {
    const official = dishResponseSchema.parse(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);
    const rows = toContributionRows(official.nutrition.contributions);
    assert.deepEqual(
      rows.map((row) => [row.key, row.occurrence, row.occurrences]),
      [
        ['rice_flour#1', 1, 1],
        ['egg_raw#1', 1, 1],
        ['water#1', 1, 1],
      ],
    );
  });

  it('nguyên liệu lặp: giữ mọi dòng với đúng số AI trả, không cộng gộp, key không trùng', () => {
    const dish = dishResponseSchema.parse(officialDishWithRepeatedEgg());
    const rows = toContributionRows(dish.nutrition.contributions);
    assert.equal(rows.length, dish.nutrition.contributions.length);
    assert.equal(new Set(rows.map((row) => row.key)).size, rows.length);
    rows.forEach((row, index) => assert.equal(row.line, dish.nutrition.contributions[index]));
    const eggs = rows.filter((row) => row.line.ingredient_id === 'egg_raw');
    assert.deepEqual(
      eggs.map((row) => [row.key, row.occurrence, row.occurrences, row.line.grams]),
      [
        ['egg_raw#1', 1, 2, 50],
        ['egg_raw#2', 2, 2, 20],
      ],
    );
    assert.equal(eggs[1].line.nutrients.energy_kcal, 30);
  });

  it('danh sách rỗng', () => {
    assert.deepEqual(toContributionRows([]), []);
  });
});

describe('safeExternalUrl', () => {
  it('chỉ nhận https', () => {
    assert.equal(safeExternalUrl('https://fdc.nal.usda.gov/'), 'https://fdc.nal.usda.gov/');
    assert.equal(safeExternalUrl('javascript:alert(1)'), null);
    assert.equal(safeExternalUrl('http://internal-host:5001/'), null);
    assert.equal(safeExternalUrl('not a url'), null);
    assert.equal(safeExternalUrl(null), null);
  });
});

describe('nutritionUrl', () => {
  it('đọc ?dish= hợp lệ, bỏ qua giá trị sai định dạng', () => {
    assert.equal(readDishKeyFromSearch('?dish=pho_bo'), 'pho_bo');
    assert.equal(readDishKeyFromSearch('?dish=Pho%20Bo'), null);
    assert.equal(readDishKeyFromSearch('?dish=../admin'), null);
    assert.equal(readDishKeyFromSearch(''), null);
  });

  it('đặt/xoá ?dish= nhưng giữ query và hash khác', () => {
    assert.equal(
      buildPathWithDishKey('http://localhost:3000/ai-nutri?x=1#top', 'goi_cuon'),
      '/ai-nutri?x=1&dish=goi_cuon#top',
    );
    assert.equal(
      buildPathWithDishKey('http://localhost:3000/ai-nutri?dish=pho_bo', null),
      '/ai-nutri',
    );
  });
});
