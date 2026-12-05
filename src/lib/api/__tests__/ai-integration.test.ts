import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  classifyAiRequestError,
  DEFAULT_UNRECOGNIZED_MESSAGE,
  getRestaurantDisplayName,
  MAX_FOOD_IMAGE_BYTES,
  parseFoodNutrition,
  parseImageSearchResponse,
  parseWeatherRecommendation,
  validateFoodImageFile,
} from '../aiIntegration';

// Body mẫu theo contract Core BE #51 (`restaurants.service.ts#searchByImage`).
const recognizedBody = {
  data: [{ id: 'r1', name: 'Phở Hùng' }],
  detectedFood: 'Phở bò',
  confidence: 0.87,
  isConfident: true,
  nutrition: { calories: 450, protein_g: 25, carbs_g: 60, fat_g: 12, serving_desc: '1 tô (500g)' },
  englishName: 'Vietnamese Beef Noodle Soup (Pho)',
  similarDishes: ['Bún Bò Huế', 'Phở Gà'],
  touristGuide: 'A world-famous Vietnamese staple.',
  total: 1,
};

describe('parseImageSearchResponse', () => {
  it('đọc detectedFood/confidence/nutrition (không đọc food_name)', () => {
    const r = parseImageSearchResponse(recognizedBody);
    assert.equal(r.kind, 'recognized');
    if (r.kind !== 'recognized') return;
    assert.equal(r.foodName, 'Phở bò');
    assert.equal(r.confidence, 0.87);
    assert.equal(r.isConfident, true);
    assert.deepEqual(r.nutrition, {
      calories: 450,
      proteinG: 25,
      carbsG: 60,
      fatG: 12,
      servingDesc: '1 tô (500g)',
    });
    assert.equal(r.englishName, 'Vietnamese Beef Noodle Soup (Pho)');
    assert.deepEqual(r.similarDishes, ['Bún Bò Huế', 'Phở Gà']);
    assert.equal(r.restaurants.length, 1);
  });

  it('body cũ chỉ có food_name không được coi là nhận diện thành công', () => {
    const r = parseImageSearchResponse({ food_name: 'Phở', confidence: 0.9 });
    assert.equal(r.kind, 'unrecognized');
  });

  it('detectedFood null → unrecognized với message của BE, không có món mặc định', () => {
    const r = parseImageSearchResponse({
      data: [],
      total: 0,
      detectedFood: null,
      confidence: 0.12,
      isConfident: false,
      message: 'Không nhận diện được món ăn',
    });
    assert.deepEqual(r, {
      kind: 'unrecognized',
      message: 'Không nhận diện được món ăn',
      confidence: 0.12,
    });
  });

  it('body rỗng/không phải object → unrecognized với message mặc định', () => {
    for (const body of [null, undefined, '', [], {}, { detectedFood: '   ' }]) {
      const r = parseImageSearchResponse(body);
      assert.equal(r.kind, 'unrecognized');
      if (r.kind === 'unrecognized') assert.equal(r.message, DEFAULT_UNRECOGNIZED_MESSAGE);
    }
  });

  it('không tự điền độ tin cậy khi BE không trả hoặc sai miền', () => {
    for (const confidence of [undefined, null, 'cao', Number.NaN, 1.5, -0.1]) {
      const r = parseImageSearchResponse({ ...recognizedBody, confidence });
      assert.equal(r.kind, 'recognized');
      if (r.kind === 'recognized') assert.equal(r.confidence, null);
    }
  });

  it('isConfident false được giữ nguyên (độ tin cậy thấp)', () => {
    const r = parseImageSearchResponse({ ...recognizedBody, isConfident: false });
    assert.equal(r.kind === 'recognized' && r.isConfident, false);
  });

  it('nutrition null/thiếu → null, không tạo dinh dưỡng giả', () => {
    const r = parseImageSearchResponse({
      ...recognizedBody,
      nutrition: null,
      similarDishes: 'x',
      data: null,
    });
    assert.equal(r.kind, 'recognized');
    if (r.kind !== 'recognized') return;
    assert.equal(r.nutrition, null);
    assert.deepEqual(r.similarDishes, []);
    assert.deepEqual(r.restaurants, []);
  });
});

describe('parseFoodNutrition', () => {
  it('thiếu chỉ số chính → null', () => {
    assert.equal(parseFoodNutrition({ calories: 450, protein_g: 25, carbs_g: 60 }), null);
    assert.equal(
      parseFoodNutrition({ calories: '450', protein_g: 25, carbs_g: 60, fat_g: 12 }),
      null,
    );
    assert.equal(parseFoodNutrition([]), null);
  });

  it('serving_desc tuỳ chọn', () => {
    assert.deepEqual(parseFoodNutrition({ calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }), {
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      servingDesc: null,
    });
  });
});

describe('validateFoodImageFile', () => {
  it('nhận JPEG/PNG/WEBP trong giới hạn 8MB', () => {
    assert.equal(validateFoodImageFile({ type: 'image/jpeg', size: 1024 }), null);
    assert.equal(validateFoodImageFile({ type: 'IMAGE/PNG', size: MAX_FOOD_IMAGE_BYTES }), null);
    assert.equal(validateFoodImageFile({ type: 'image/webp', size: 10 }), null);
  });

  it('từ chối MIME khác, file quá lớn, file rỗng', () => {
    assert.match(validateFoodImageFile({ type: 'image/gif', size: 10 }) ?? '', /Định dạng/);
    assert.match(validateFoodImageFile({ type: '', size: 10 }) ?? '', /Định dạng/);
    assert.match(
      validateFoodImageFile({ type: 'image/jpeg', size: MAX_FOOD_IMAGE_BYTES + 1 }) ?? '',
      /8MB/,
    );
    assert.match(validateFoodImageFile({ type: 'image/jpeg', size: 0 }) ?? '', /rỗng/);
  });
});

describe('classifyAiRequestError', () => {
  it('503 → unavailable, retryable, dùng message của BE', () => {
    const e = classifyAiRequestError({
      response: {
        status: 503,
        data: { message: 'Dịch vụ nhận diện món ăn tạm thời không khả dụng' },
      },
    });
    assert.deepEqual(e, {
      kind: 'unavailable',
      status: 503,
      message: 'Dịch vụ nhận diện món ăn tạm thời không khả dụng',
      retryable: true,
    });
  });

  it('502/504 gateway không có message → câu mặc định, retryable', () => {
    const e = classifyAiRequestError({
      response: { status: 504, data: '<html>Gateway Timeout</html>' },
    });
    assert.equal(e.kind, 'unavailable');
    assert.equal(e.retryable, true);
    assert.match(e.message, /không khả dụng/);
  });

  it('400 → invalid_input, không retry', () => {
    const e = classifyAiRequestError({
      response: {
        status: 400,
        data: { message: 'Tọa độ không hợp lệ: cần cả lat (-90..90) và lon (-180..180)' },
      },
    });
    assert.equal(e.kind, 'invalid_input');
    assert.equal(e.retryable, false);
    assert.match(e.message, /Tọa độ/);
  });

  it('message dạng mảng (ValidationPipe) được nối lại', () => {
    const e = classifyAiRequestError({
      response: { status: 400, data: { message: ['a', '', 'b'] } },
    });
    assert.equal(e.message, 'a, b');
  });

  it('413 → too_large, không retry', () => {
    const e = classifyAiRequestError({ response: { status: 413, data: {} } });
    assert.equal(e.kind, 'too_large');
    assert.equal(e.retryable, false);
    assert.match(e.message, /8MB/);
  });

  it('không có response (timeout/mất mạng) → network, retryable', () => {
    const e = classifyAiRequestError({
      code: 'ECONNABORTED',
      message: 'timeout of 15000ms exceeded',
    });
    assert.equal(e.kind, 'network');
    assert.equal(e.status, null);
    assert.equal(e.retryable, true);
  });

  it('giá trị lạ (không phải object) vẫn trả lỗi hợp lệ', () => {
    const e = classifyAiRequestError(undefined);
    assert.equal(e.kind, 'network');
    assert.ok(e.message.length > 0);
  });
});

describe('parseWeatherRecommendation', () => {
  const okBody = {
    weather: {
      temperature: 31.6,
      condition_text: 'Trời quang',
      condition_code: 0,
      banner_title: 'Nắng nóng 32°C',
      banner_desc: 'Ưu tiên món mát.',
      weather_type: 'hot',
    },
    data: [{ id: 'r1', name: 'Chè Khúc Bạch' }],
    total: 1,
  };

  it('đọc đúng shape { weather, data, total }', () => {
    const r = parseWeatherRecommendation(okBody);
    assert.ok(r);
    assert.equal(r.weather.temperature, 31.6);
    assert.equal(r.weather.bannerTitle, 'Nắng nóng 32°C');
    assert.equal(r.weather.weatherType, 'hot');
    assert.equal(r.restaurants.length, 1);
  });

  it('thiếu weather hoặc nhiệt độ → null, không tự điền nhiệt độ', () => {
    assert.equal(parseWeatherRecommendation(null), null);
    assert.equal(parseWeatherRecommendation({ data: [] }), null);
    assert.equal(parseWeatherRecommendation({ weather: { condition_text: 'Mưa' } }), null);
    assert.equal(parseWeatherRecommendation({ weather: { temperature: '24' } }), null);
  });

  it('data không phải mảng → danh sách quán rỗng', () => {
    const r = parseWeatherRecommendation({ ...okBody, data: undefined });
    assert.deepEqual(r?.restaurants, []);
  });
});

describe('getRestaurantDisplayName', () => {
  it('ưu tiên name, rồi tenQuan; bỏ bản ghi không có tên', () => {
    assert.equal(getRestaurantDisplayName({ name: 'A', tenQuan: 'B' }), 'A');
    assert.equal(getRestaurantDisplayName({ tenQuan: 'B' }), 'B');
    assert.equal(getRestaurantDisplayName({ name: '' }), null);
    assert.equal(getRestaurantDisplayName(null), null);
  });
});
