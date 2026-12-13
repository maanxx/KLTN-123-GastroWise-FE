/**
 * Fixture cho test Nutrition. KHÔNG dùng trong app.
 *
 * - Hằng số không có tiền tố `SYNTHETIC_`: payload THẬT của AI `main` c0d8124
 *   (`nutrition_main.py`, gọi in-process ngày 2026-12-13). Core N3a chuyển nguyên payload này.
 * - Tiền tố `SYNTHETIC_`: dữ liệu GIẢ LẬP chỉ để kiểm thử nhánh "có dữ liệu chính thức".
 *   Sinh bởi chính engine AI với công thức `bot_chien` giả (100 g bột gạo, 50 g trứng,
 *   50 g nước, nguồn công thức coi như đã xác minh), giống `tests/test_nutrition_api.py`
 *   của repo AI. Không phải dữ liệu dinh dưỡng thật của món nào.
 *
 * File được sinh tự động từ response JSON; không sửa tay số liệu.
 */

/** `GET /nutrition/dishes`. */
export const DISH_LIST = {
  dishes: [
    {
      dish_key: 'pho_bo',
      model_class: 'Pho',
      name_vi: 'Phở bò',
      name_en: 'Vietnamese beef noodle soup (pho)',
      data_quality: 'reference_proxy',
      official: false,
      blockers: [
        'team recipe not weighed',
        'ingredient beef_broth: proxy match (a different food), not eligible for recipe_derived',
        'ingredient chili_red_raw: close match without match_note',
        'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
      ],
    },
    {
      dish_key: 'banh_mi_thit',
      model_class: 'Banh-Mi',
      name_vi: 'Bánh mì thịt',
      name_en: 'Vietnamese baguette sandwich (banh mi)',
      data_quality: 'no_data',
      official: false,
      blockers: [
        'team recipe not weighed',
        'ingredient baguette_vn: proxy match (a different food), not eligible for recipe_derived',
        'ingredient liver_pate: proxy match (a different food), not eligible for recipe_derived',
        'ingredient mayonnaise: proxy match (a different food), not eligible for recipe_derived',
        'ingredient cha_lua: unmapped (no matching food record)',
        'ingredient chili_red_raw: close match without match_note',
        'ingredient soy_sauce: close match without match_note',
        'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
      ],
    },
    {
      dish_key: 'bun_thit_nuong',
      model_class: 'Bun',
      name_vi: 'Bún thịt nướng',
      name_en: 'Rice vermicelli with grilled pork',
      data_quality: 'no_data',
      official: false,
      blockers: [
        'team recipe not weighed',
        'ingredient lettuce_raw: close match without match_note',
        'ingredient perilla_raw: unmapped (no matching food record)',
        'ingredient cooking_oil: proxy match (a different food), not eligible for recipe_derived',
        'ingredient chili_red_raw: close match without match_note',
        'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
      ],
    },
    {
      dish_key: 'goi_cuon',
      model_class: 'Goi-Cuon',
      name_vi: 'Gỏi cuốn tôm thịt',
      name_en: 'Vietnamese fresh spring rolls (shrimp and pork)',
      data_quality: 'reference_proxy',
      official: false,
      blockers: [
        'team recipe not weighed',
        'ingredient shrimp_cooked: close match without match_note',
        'ingredient lettuce_raw: close match without match_note',
        'ingredient perilla_raw: unmapped (no matching food record)',
        'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
      ],
    },
    {
      dish_key: 'bot_chien',
      model_class: 'Bot Chien',
      name_vi: 'Bột chiên',
      name_en: 'Fried rice-flour cake with egg',
      data_quality: 'no_data',
      official: false,
      blockers: [
        'team recipe not weighed',
        'ingredient tapioca_starch: proxy match (a different food), not eligible for recipe_derived',
        'ingredient cooking_oil: proxy match (a different food), not eligible for recipe_derived',
        'ingredient soy_sauce: close match without match_note',
        'ingredient vinegar: proxy match (a different food), not eligible for recipe_derived',
        'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
      ],
    },
  ],
  recipe_provenance_blockers: [
    'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
  ],
} as const;

/** `GET /nutrition/dishes/pho_bo` (không kèm tham chiếu). */
export const DISH_PHO_BO = {
  nutrition: {
    dish_key: 'pho_bo',
    found: true,
    data_quality: 'reference_proxy',
    blockers: [
      'team recipe not weighed',
      'ingredient beef_broth: proxy match (a different food), not eligible for recipe_derived',
      'ingredient chili_red_raw: close match without match_note',
      'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
    ],
    per_100g: null,
    recipe_grams: null,
    serving_grams: null,
    per_serving: null,
    contributions: [],
    match_notes: {
      banh_pho_cooked:
        "SR 'Rice noodles, cooked' không phân biệt sợi dẹt (bánh phở) và sợi tròn; độ ẩm thực tế phụ thuộc cách trụng.",
      beef_eye_round_raw:
        'Cắt thịt Mỹ (eye of round, lean only, 0" fat, all grades); thịt bò tái Việt Nam thường là thăn/bắp, mỡ thực tế có thể cao hơn.',
      beef_brisket_raw:
        'Nạm/gầu thực tế có thể còn mỡ; bản SR là lean only, trimmed 0" fat. Khi nấu chín trọng lượng giảm (cần hệ số hao hụt ở N2).',
      beef_broth:
        'Nước dùng phở có xương, mỡ, gia vị (quế, hồi, gừng, đường phèn) và nồng độ khác stock Mỹ; năng lượng thực tế có thể cao hơn đáng kể do mỡ nổi.',
      basil_raw:
        'SR là sweet basil; húng quế Việt Nam (Thai basil) là giống khác, khối lượng dùng rất nhỏ.',
      fish_sauce: 'Độ đạm nước mắm Việt Nam thay đổi theo loại (độ đạm ghi trên nhãn).',
    },
    references: [
      {
        source: {
          source_id: 'usda_fdc_fndds_2021_2023',
          name: 'USDA FoodData Central - FNDDS 2021-2023 (Survey foods)',
          license: 'CC0-1.0',
          url: 'https://fdc.nal.usda.gov/',
          citation:
            'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
          verification: 'verified',
          usable_for_values: true,
          food_id: '2707124',
          food_code: '28310330',
          description: 'Soup, pho, with meat',
        },
        match_quality: 'proxy',
        match_note:
          "FNDDS 'Soup, pho, with meat' (công thức Mỹ, 100 g gồm 50 g nước, 20 g bánh phở, 20 g thịt bò...). Tỷ lệ nước dùng/bánh/thịt của tô phở Việt Nam có thể khác; chỉ dùng làm tham chiếu so sánh.",
        per_100g: null,
        portions: {},
      },
    ],
    recipe: {
      status: 'pending_weighing',
      measured_by: null,
      measured_on: null,
    },
    assumptions: [],
  },
  official: false,
  reference_values_included: false,
  reference_notice: null,
} as const;

/** `GET /nutrition/dishes/pho_bo?include_reference_values=true`. */
export const DISH_PHO_BO_WITH_REFERENCE = {
  nutrition: {
    dish_key: 'pho_bo',
    found: true,
    data_quality: 'reference_proxy',
    blockers: [
      'team recipe not weighed',
      'ingredient beef_broth: proxy match (a different food), not eligible for recipe_derived',
      'ingredient chili_red_raw: close match without match_note',
      'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
    ],
    per_100g: null,
    recipe_grams: null,
    serving_grams: null,
    per_serving: null,
    contributions: [],
    match_notes: {
      banh_pho_cooked:
        "SR 'Rice noodles, cooked' không phân biệt sợi dẹt (bánh phở) và sợi tròn; độ ẩm thực tế phụ thuộc cách trụng.",
      beef_eye_round_raw:
        'Cắt thịt Mỹ (eye of round, lean only, 0" fat, all grades); thịt bò tái Việt Nam thường là thăn/bắp, mỡ thực tế có thể cao hơn.',
      beef_brisket_raw:
        'Nạm/gầu thực tế có thể còn mỡ; bản SR là lean only, trimmed 0" fat. Khi nấu chín trọng lượng giảm (cần hệ số hao hụt ở N2).',
      beef_broth:
        'Nước dùng phở có xương, mỡ, gia vị (quế, hồi, gừng, đường phèn) và nồng độ khác stock Mỹ; năng lượng thực tế có thể cao hơn đáng kể do mỡ nổi.',
      basil_raw:
        'SR là sweet basil; húng quế Việt Nam (Thai basil) là giống khác, khối lượng dùng rất nhỏ.',
      fish_sauce: 'Độ đạm nước mắm Việt Nam thay đổi theo loại (độ đạm ghi trên nhãn).',
    },
    references: [
      {
        source: {
          source_id: 'usda_fdc_fndds_2021_2023',
          name: 'USDA FoodData Central - FNDDS 2021-2023 (Survey foods)',
          license: 'CC0-1.0',
          url: 'https://fdc.nal.usda.gov/',
          citation:
            'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
          verification: 'verified',
          usable_for_values: true,
          food_id: '2707124',
          food_code: '28310330',
          description: 'Soup, pho, with meat',
        },
        match_quality: 'proxy',
        match_note:
          "FNDDS 'Soup, pho, with meat' (công thức Mỹ, 100 g gồm 50 g nước, 20 g bánh phở, 20 g thịt bò...). Tỷ lệ nước dùng/bánh/thịt của tô phở Việt Nam có thể khác; chỉ dùng làm tham chiếu so sánh.",
        per_100g: {
          energy_kcal: 77.0,
          protein_g: 5.81,
          carbs_g: 5.6,
          fat_g: 3.33,
        },
        portions: {
          '1 cup': 245.0,
        },
      },
    ],
    recipe: {
      status: 'pending_weighing',
      measured_by: null,
      measured_on: null,
    },
    assumptions: [],
  },
  official: false,
  reference_values_included: true,
  reference_notice:
    "Reference data only, not official nutrition for this dish: values describe a dish-level reference record (e.g. USDA FNDDS, a US recipe), which is a proxy for the Vietnamese dish. Show them labelled as reference, never as the dish's nutrition.",
} as const;

/** `GET /nutrition/dishes/bot_chien` (no_data, không có tham chiếu). */
export const DISH_BOT_CHIEN = {
  nutrition: {
    dish_key: 'bot_chien',
    found: true,
    data_quality: 'no_data',
    blockers: [
      'team recipe not weighed',
      'ingredient tapioca_starch: proxy match (a different food), not eligible for recipe_derived',
      'ingredient cooking_oil: proxy match (a different food), not eligible for recipe_derived',
      'ingredient soy_sauce: close match without match_note',
      'ingredient vinegar: proxy match (a different food), not eligible for recipe_derived',
      'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
    ],
    per_100g: null,
    recipe_grams: null,
    serving_grams: null,
    per_serving: null,
    contributions: [],
    match_notes: {
      tapioca_starch:
        'SR không có bột năng (tapioca starch); dùng tapioca hạt khô (cùng là tinh bột sắn, thành phần gần như tinh bột).',
      cooking_oil:
        'Dầu ăn Việt Nam thường là dầu đậu nành hoặc dầu pha; mọi dầu thực vật ~100 g chất béo/100 g. Lượng dầu thấm khi chiên phải cân (trước/sau).',
      vinegar:
        'Giấm gạo Việt Nam không có trong SR; dùng giấm chưng cất (năng lượng rất thấp, ảnh hưởng không đáng kể).',
      daikon_raw:
        'Đồ chua ngâm đường-giấm: số liệu là củ cải sống, chưa tính đường hấp thụ khi ngâm.',
      carrot_raw:
        'Đồ chua ngâm đường-giấm: số liệu là cà rốt sống, chưa tính đường hấp thụ khi ngâm.',
    },
    references: [],
    recipe: {
      status: 'pending_weighing',
      measured_by: null,
      measured_on: null,
    },
    assumptions: [],
  },
  official: false,
  reference_values_included: false,
  reference_notice: null,
} as const;

/** `GET /nutrition/dishes/bot_chien?include_reference_values=true` (không có số tham chiếu). */
export const DISH_BOT_CHIEN_WITH_REFERENCE = {
  nutrition: {
    dish_key: 'bot_chien',
    found: true,
    data_quality: 'no_data',
    blockers: [
      'team recipe not weighed',
      'ingredient tapioca_starch: proxy match (a different food), not eligible for recipe_derived',
      'ingredient cooking_oil: proxy match (a different food), not eligible for recipe_derived',
      'ingredient soy_sauce: close match without match_note',
      'ingredient vinegar: proxy match (a different food), not eligible for recipe_derived',
      'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
    ],
    per_100g: null,
    recipe_grams: null,
    serving_grams: null,
    per_serving: null,
    contributions: [],
    match_notes: {
      tapioca_starch:
        'SR không có bột năng (tapioca starch); dùng tapioca hạt khô (cùng là tinh bột sắn, thành phần gần như tinh bột).',
      cooking_oil:
        'Dầu ăn Việt Nam thường là dầu đậu nành hoặc dầu pha; mọi dầu thực vật ~100 g chất béo/100 g. Lượng dầu thấm khi chiên phải cân (trước/sau).',
      vinegar:
        'Giấm gạo Việt Nam không có trong SR; dùng giấm chưng cất (năng lượng rất thấp, ảnh hưởng không đáng kể).',
      daikon_raw:
        'Đồ chua ngâm đường-giấm: số liệu là củ cải sống, chưa tính đường hấp thụ khi ngâm.',
      carrot_raw:
        'Đồ chua ngâm đường-giấm: số liệu là cà rốt sống, chưa tính đường hấp thụ khi ngâm.',
    },
    references: [],
    recipe: {
      status: 'pending_weighing',
      measured_by: null,
      measured_on: null,
    },
    assumptions: [],
  },
  official: false,
  reference_values_included: false,
  reference_notice: null,
} as const;

/** `POST /nutrition/dishes/pho_bo/portion` body `{"unit":"grams","amount":350}`. */
export const PORTION_PHO_BO_GRAMS = {
  dish_key: 'pho_bo',
  data_quality: 'reference_proxy',
  official: false,
  portion: {
    dish_key: 'pho_bo',
    unit: 'grams',
    amount: 350.0,
    size: null,
    grams: null,
    portion_source: null,
    nutrients: null,
    reason: 'dish is reference_proxy: no official numbers',
  },
  blockers: [
    'team recipe not weighed',
    'ingredient beef_broth: proxy match (a different food), not eligible for recipe_derived',
    'ingredient chili_red_raw: close match without match_note',
    'recipe provenance: source team_weighed_recipes (team recipe grams) has no verified origin and license yet (Q151/Q156)',
  ],
} as const;

/** `GET /nutrition/ingredients/onion_raw` (official). */
export const INGREDIENT_ONION_RAW = {
  ingredient: {
    ingredient_id: 'onion_raw',
    found: true,
    name_vi: 'Hành tây',
    name_en: 'Onions, raw',
    state: 'raw',
    match_quality: 'exact',
    match_note: null,
    source: {
      source_id: 'usda_fdc_sr_legacy_2018_04',
      name: 'USDA FoodData Central - SR Legacy',
      license: 'CC0-1.0',
      url: 'https://fdc.nal.usda.gov/',
      citation:
        'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
      verification: 'verified',
      usable_for_values: true,
      food_id: '170000',
      food_code: '11282',
      description: 'Onions, raw',
    },
    per_100g: {
      energy_kcal: 40.0,
      protein_g: 1.1,
      carbs_g: 9.34,
      fat_g: 0.1,
    },
    eligible_for_recipe: true,
    blockers: [],
  },
  official: true,
} as const;

/** `GET /nutrition/ingredients/cooking_oil` (proxy, không có số). */
export const INGREDIENT_COOKING_OIL = {
  ingredient: {
    ingredient_id: 'cooking_oil',
    found: true,
    name_vi: 'Dầu ăn',
    name_en: 'Oil, soybean, salad or cooking',
    state: 'processed',
    match_quality: 'proxy',
    match_note:
      'Dầu ăn Việt Nam thường là dầu đậu nành hoặc dầu pha; mọi dầu thực vật ~100 g chất béo/100 g. Lượng dầu thấm khi chiên phải cân (trước/sau).',
    source: {
      source_id: 'usda_fdc_sr_legacy_2018_04',
      name: 'USDA FoodData Central - SR Legacy',
      license: 'CC0-1.0',
      url: 'https://fdc.nal.usda.gov/',
      citation:
        'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
      verification: 'verified',
      usable_for_values: true,
      food_id: '171411',
      food_code: '4044',
      description: 'Oil, soybean, salad or cooking',
    },
    per_100g: {
      energy_kcal: null,
      protein_g: null,
      carbs_g: null,
      fat_g: null,
    },
    eligible_for_recipe: false,
    blockers: [
      'ingredient cooking_oil: proxy match (a different food), not eligible for recipe_derived',
    ],
  },
  official: false,
} as const;

/** GIẢ LẬP (chỉ cho test): món `recipe_derived` giả lập. */
export const SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN = {
  nutrition: {
    dish_key: 'bot_chien',
    found: true,
    data_quality: 'recipe_derived',
    blockers: [],
    per_100g: {
      energy_kcal: 237.5,
      protein_g: 8.0,
      carbs_g: 40.25,
      fat_g: 3.5,
    },
    recipe_grams: 200.0,
    serving_grams: 300.0,
    per_serving: {
      energy_kcal: 712.5,
      protein_g: 24.0,
      carbs_g: 120.75,
      fat_g: 10.5,
    },
    contributions: [
      {
        ingredient_id: 'rice_flour',
        grams: 100.0,
        match_quality: 'exact',
        match_note: null,
        source: {
          source_id: 'usda_fdc_sr_legacy_2018_04',
          name: 'USDA FoodData Central - SR Legacy',
          license: 'CC0-1.0',
          url: 'https://fdc.nal.usda.gov/',
          citation:
            'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
          verification: 'verified',
          usable_for_values: true,
          food_id: '169714',
          food_code: '20061',
          description: 'Rice flour, white, unenriched',
        },
        nutrients: {
          energy_kcal: 400.0,
          protein_g: 10.0,
          carbs_g: 80.0,
          fat_g: 2.0,
        },
      },
      {
        ingredient_id: 'egg_raw',
        grams: 50.0,
        match_quality: 'exact',
        match_note: null,
        source: {
          source_id: 'usda_fdc_sr_legacy_2018_04',
          name: 'USDA FoodData Central - SR Legacy',
          license: 'CC0-1.0',
          url: 'https://fdc.nal.usda.gov/',
          citation:
            'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
          verification: 'verified',
          usable_for_values: true,
          food_id: '171287',
          food_code: '1123',
          description: 'Egg, whole, raw, fresh',
        },
        nutrients: {
          energy_kcal: 75.0,
          protein_g: 6.0,
          carbs_g: 0.5,
          fat_g: 5.0,
        },
      },
      {
        ingredient_id: 'water',
        grams: 50.0,
        match_quality: 'exact',
        match_note: null,
        source: {
          source_id: 'usda_fdc_sr_legacy_2018_04',
          name: 'USDA FoodData Central - SR Legacy',
          license: 'CC0-1.0',
          url: 'https://fdc.nal.usda.gov/',
          citation:
            'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
          verification: 'verified',
          usable_for_values: true,
          food_id: '173647',
          food_code: '14411',
          description: 'Beverages, water, tap, drinking',
        },
        nutrients: {
          energy_kcal: 0.0,
          protein_g: 0.0,
          carbs_g: 0.0,
          fat_g: 0.0,
        },
      },
    ],
    match_notes: {},
    references: [],
    recipe: {
      status: 'weighed',
      measured_by: 'test',
      measured_on: '2026-12-20',
    },
    assumptions: [
      'no cooking yield or retention factor applied (Q149 open): recipe weight is the sum of the weighed ingredient grams, each in the state its entry declares',
    ],
  },
  official: true,
  reference_values_included: false,
  reference_notice: null,
} as const;

/** GIẢ LẬP (chỉ cho test): khẩu phần 150 g của món giả lập. */
export const SYNTHETIC_OFFICIAL_PORTION_GRAMS = {
  dish_key: 'bot_chien',
  data_quality: 'recipe_derived',
  official: true,
  portion: {
    dish_key: 'bot_chien',
    unit: 'grams',
    amount: 150.0,
    size: null,
    grams: 150.0,
    portion_source: 'user_confirmed',
    nutrients: {
      energy_kcal: 356.25,
      protein_g: 12.0,
      carbs_g: 60.375,
      fat_g: 5.25,
    },
    reason: null,
  },
  blockers: [],
} as const;

/** GIẢ LẬP (chỉ cho test): khẩu phần cỡ M của món giả lập. */
export const SYNTHETIC_OFFICIAL_PORTION_SIZE_M = {
  dish_key: 'bot_chien',
  data_quality: 'recipe_derived',
  official: true,
  portion: {
    dish_key: 'bot_chien',
    unit: 'size',
    amount: null,
    size: 'M',
    grams: 300.0,
    portion_source: 'default_portion',
    nutrients: {
      energy_kcal: 712.5,
      protein_g: 24.0,
      carbs_g: 120.75,
      fat_g: 10.5,
    },
    reason: null,
  },
  blockers: [],
} as const;

/** GIẢ LẬP (chỉ cho test): khẩu phần cỡ S (chưa có khối lượng cân). */
export const SYNTHETIC_OFFICIAL_PORTION_SIZE_S = {
  dish_key: 'bot_chien',
  data_quality: 'recipe_derived',
  official: true,
  portion: {
    dish_key: 'bot_chien',
    unit: 'size',
    amount: null,
    size: 'S',
    grams: null,
    portion_source: null,
    nutrients: null,
    reason: 'no weighed weight for size S',
  },
  blockers: [],
} as const;

/** GIẢ LẬP (chỉ cho test): khẩu phần 2 phần (chưa có khối lượng mỗi phần). */
export const SYNTHETIC_OFFICIAL_PORTION_COUNT = {
  dish_key: 'bot_chien',
  data_quality: 'recipe_derived',
  official: true,
  portion: {
    dish_key: 'bot_chien',
    unit: 'count',
    amount: 2.0,
    size: null,
    grams: null,
    portion_source: null,
    nutrients: null,
    reason: 'no weighed unit weight for this dish',
  },
  blockers: [],
} as const;
