/**
 * Phiên 52, Web-1 (R01, Q184, Q112): User Web chịu được hợp đồng `null` của BE-1
 * và response hiện tại, không bịa SĐT, giá, giờ, điểm, địa chỉ hay ảnh.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { LEGACY_SEEDED_FAVORITES, migrateFavoritesStorage } from '../favoritesMigration';
import { formatPriceRange, resolveRestaurantRating } from '../restaurantCard';
import {
  RESTAURANT_MISSING_LABELS,
  normalizePhoneForDial,
  toRestaurantDetail,
  toTelHref,
} from '../restaurantDetail';

const MISSING: unknown[] = [null, undefined, '', '   '];

// Dạng DTO Core hiện tại (mapRestaurantToDTO, BE main 9b494df): đủ trường.
const CURRENT = {
  _id: '6650a1b2c3d4e5f600000001',
  name: 'Quán Bún Bò Huế O Xuân',
  tenQuan: 'Quán Bún Bò Huế O Xuân',
  address: '12 Nguyễn Trãi, Quận 1',
  diaChi: '12 Nguyễn Trãi, Quận 1',
  coverImage: 'https://cdn.example/bun-bo.jpg',
  avatarUrl: 'https://cdn.example/bun-bo.jpg',
  rating: 4.3,
  diemTrungBinh: 4.3,
  ratingScale: '5_point',
  ratingSource: 'imported',
  reviewsCount: 3,
  priceRange: '35.000đ - 60.000đ',
  giaCa: '35.000đ - 60.000đ',
  openingHours: '06:00 - 21:00',
  gioMoCua: '06:00 - 21:00',
  phone: '028 3822 1234',
  contactPhone: '028 3822 1234',
  lat: 10.77,
  lon: 106.7,
  status: 'open',
};

// Dạng sau BE-1 (Q184): trường thiếu là null; Core vẫn gửi 3.0 + ratingScale 'default' khi chưa có điểm.
const NULLS = {
  _id: '6650a1b2c3d4e5f600000002',
  name: null,
  tenQuan: null,
  address: null,
  diaChi: null,
  coverImage: '',
  avatarUrl: '',
  rating: 3,
  diemTrungBinh: 3,
  ratingScale: 'default',
  ratingSource: 'none',
  reviewsCount: 0,
  priceRange: null,
  giaCa: null,
  openingHours: null,
  gioMoCua: null,
  openTime: null,
  phone: null,
  contactPhone: null,
  lat: null,
  lon: null,
  status: null,
};

describe('toRestaurantDetail với hợp đồng null (BE-1)', () => {
  const d = toRestaurantDetail(NULLS);
  it('không bịa giá trị nào', () => {
    assert.equal(d.name, '');
    assert.equal(d.address, '');
    assert.equal(d.coverImage, null);
    assert.equal(d.rating, null, 'điểm trung tính 3.0 của Core không được hiển thị');
    assert.equal(d.priceRange, null);
    assert.equal(d.openTime, null);
    assert.equal(d.closeTime, null);
    assert.equal(d.openingHoursText, null);
    assert.equal(d.phone, null);
    assert.equal(d.status, null);
    assert.equal(d.lat, null);
  });
  it('không có link gọi khi thiếu SĐT', () => assert.equal(toTelHref(d.phone), null));
});

describe('toRestaurantDetail với response hiện tại (tương thích)', () => {
  const d = toRestaurantDetail(CURRENT);
  it('giữ nguyên dữ liệu thật', () => {
    assert.equal(d.name, 'Quán Bún Bò Huế O Xuân');
    assert.equal(d.address, '12 Nguyễn Trãi, Quận 1');
    assert.equal(d.rating, 4.3);
    assert.equal(d.priceRange, formatPriceRange('35.000đ - 60.000đ'));
    assert.deepEqual([d.openTime, d.closeTime], ['06:00', '21:00']);
    assert.equal(d.openingHoursText, null);
    assert.equal(d.phone, '028 3822 1234');
    assert.equal(toTelHref(d.phone), 'tel:02838221234');
    assert.equal(d.status, 'open');
  });
  it('giờ mở cửa không đúng dạng "HH:MM - HH:MM" thì giữ nguyên văn, không báo thiếu', () => {
    const x = toRestaurantDetail({
      ...CURRENT,
      gioMoCua: 'Sáng 6h - 10h, tối 17h - 22h',
      openingHours: null,
    });
    assert.deepEqual([x.openTime, x.closeTime], [null, null]);
    assert.equal(x.openingHoursText, 'Sáng 6h - 10h, tối 17h - 22h');
  });
  it('đọc SĐT từ `phone` khi thiếu `contactPhone`', () => {
    assert.equal(
      toRestaurantDetail({ ...CURRENT, contactPhone: null, phone: '0901234567' }).phone,
      '0901234567',
    );
  });
  it('mọi biến thể thiếu (null, undefined, rỗng, khoảng trắng) đều ra null', () => {
    for (const v of MISSING) {
      const x = toRestaurantDetail({
        _id: 'x',
        giaCa: v,
        priceRange: v,
        gioMoCua: v,
        openingHours: v,
        contactPhone: v,
        phone: v,
      });
      assert.equal(x.priceRange, null);
      assert.equal(x.openingHoursText, null);
      assert.equal(x.phone, null);
    }
  });
});

describe('toTelHref / normalizePhoneForDial', () => {
  it('chỉ dựng tel: từ số hợp lệ', () => {
    assert.equal(toTelHref('0901.234.567'), 'tel:0901234567');
    assert.equal(toTelHref('(028) 3822-1234'), 'tel:02838221234');
    assert.equal(toTelHref(' +84 901 234 567 '), 'tel:+84901234567');
    for (const v of [
      ...MISSING,
      'abc',
      '0901',
      '12345',
      'tel:0901234567',
      '0901234567; x',
      '+84 1234567890123456',
    ]) {
      assert.equal(normalizePhoneForDial(v), null, String(v));
      assert.equal(toTelHref(v), null, String(v));
    }
  });
});

describe('resolveRestaurantRating', () => {
  it('ẩn điểm mặc định của Core và điểm thiếu', () => {
    assert.equal(resolveRestaurantRating({ rating: 3, ratingScale: 'default' }), null);
    assert.equal(resolveRestaurantRating({ diemTrungBinh: 3, ratingSource: 'none' }), null);
    for (const v of [...MISSING, 0, -1, 'abc'])
      assert.equal(resolveRestaurantRating({ rating: v, diemTrungBinh: v }), null);
    assert.equal(resolveRestaurantRating(null), null);
  });
  it('giữ điểm thật, quy thang 10 về 5, đọc cả rating_avg', () => {
    assert.equal(resolveRestaurantRating(CURRENT), 4.3);
    assert.equal(resolveRestaurantRating({ diemTrungBinh: 8.4, ratingSource: 'imported' }), 4.2);
    assert.equal(resolveRestaurantRating({ rating_avg: 4.5 }), 4.5);
  });
});

describe('nhãn thiếu dữ liệu (Q112)', () => {
  it('dùng câu trung tính', () => {
    assert.equal(RESTAURANT_MISSING_LABELS.price, 'Chưa có thông tin giá');
    assert.equal(RESTAURANT_MISSING_LABELS.hours, 'Chưa có giờ hoạt động');
    assert.equal(RESTAURANT_MISSING_LABELS.phone, 'Chưa có số điện thoại');
    assert.equal(RESTAURANT_MISSING_LABELS.address, 'Chưa có địa chỉ');
  });
});

describe('migrateFavoritesStorage (bỏ 2 quán mẫu khỏi bản lưu cũ)', () => {
  const seeded = LEGACY_SEEDED_FAVORITES.map((s) => ({ ...s, address: 'x', rating: 4.8 }));
  const mine = { id: 'abc123', name: 'Quán tôi lưu', address: '' };
  it('version 0: bỏ đúng mục trùng cả id và tên mẫu', () => {
    const out = migrateFavoritesStorage({ favorites: [...seeded, mine] }, 0);
    assert.deepEqual(out.favorites, [mine]);
  });
  it('giữ mục cùng id nhưng tên lấy từ API (người dùng tự thêm)', () => {
    const same = { id: LEGACY_SEEDED_FAVORITES[0].id, name: 'Tên thật từ API', address: '' };
    assert.deepEqual(migrateFavoritesStorage({ favorites: [same] }, 0).favorites, [same]);
  });
  it('version >= 1: không đổi gì', () => {
    assert.deepEqual(migrateFavoritesStorage({ favorites: seeded }, 1).favorites, seeded);
  });
  it('bản lưu hỏng → danh sách rỗng', () => {
    for (const bad of [null, undefined, 'x', 42, { favorites: 'x' }]) {
      assert.deepEqual(migrateFavoritesStorage(bad, 0).favorites, []);
    }
  });
});

// Chặn tái phát: các file hiển thị quán không được đưa lại giá trị bịa (chạy từ thư mục gốc repo).
describe('mã hiển thị quán không chứa giá trị bịa (quét mã nguồn)', () => {
  const FILES = [
    'src/components/features/restaurant/RestaurantCard.tsx',
    'src/components/features/restaurant/RestaurantInfo.tsx',
    'src/components/features/restaurant/RestaurantHero.tsx',
    'src/components/features/restaurant/RestaurantMenu.tsx',
    'src/stores/useFavoritesStore.ts',
    'src/lib/utils/restaurantDetail.ts',
    'src/lib/utils/restaurantCard.ts',
  ];
  const FORBIDDEN = [
    /unsplash\.com/,
    /picsum\.photos/,
    /0901 234 567/,
    /0912345678/,
    /\|\| ?4\.8\b/,
    /'Việt Nam'/,
    /'40\.000đ - 100\.000đ'/,
    /'30\.000đ - 150\.000đ'/,
    /'08:00 - 22:00'/,
    /'Nhà [Hh]àng GastroWise'/,
    /\|\| 'Món Việt'/,
  ];
  for (const rel of FILES) {
    it(rel, () => {
      const source = readFileSync(join(process.cwd(), rel), 'utf8');
      for (const pattern of FORBIDDEN) assert.doesNotMatch(source, pattern, `${rel}: ${pattern}`);
    });
  }
});
