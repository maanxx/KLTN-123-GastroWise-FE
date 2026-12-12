import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  averageReviewRating,
  parseOpeningHours,
  reviewRating,
  summarizeSentiment,
  toRestaurantDetail,
} from '../restaurantDetail';

const bare = { _id: 'r1', tenQuan: 'Quán Thật', diaChi: '1 Lê Lợi' };

describe('toRestaurantDetail: thiếu dữ liệu thì để trống, không bịa', () => {
  const d = toRestaurantDetail(bare, [{ _id: 'm1', name: 'Phở', price: '45000' }], [{ _id: 'v1', noiDung: 'Ngon' }]);

  it('không có ảnh bìa -> null (không picsum)', () => assert.equal(d.coverImage, null));
  it('không có điểm -> null (không 5.0)', () => assert.equal(d.rating, null));
  it('không có giờ mở cửa -> null (không 08:00-22:00)', () => {
    assert.equal(d.openTime, null);
    assert.equal(d.closeTime, null);
  });
  it('không có số điện thoại -> null', () => assert.equal(d.phone, null));
  it('không có tag -> danh sách rỗng (không "Nhà hàng")', () => assert.deepEqual(d.cuisineTypes, []));
  it('không có status -> null (không mặc định open)', () => assert.equal(d.status, null));
  it('món không có ảnh -> chuỗi rỗng (không unsplash)', () => assert.equal(d.menu[0].image, ''));
  it('review không có điểm -> null (không 5 sao)', () => assert.equal(d.reviews[0].rating, null));
  it('review không có ngày -> chuỗi rỗng (không phải hôm nay)', () => assert.equal(d.reviews[0].date, ''));
  it('reviewCount lấy từ reviewsCount, mặc định 0', () => assert.equal(d.reviewCount, 0));
  it('không chứa URL ảnh stock nào', () => assert.doesNotMatch(JSON.stringify(d), /picsum|unsplash/));
});

describe('toRestaurantDetail: giữ nguyên dữ liệu thật', () => {
  const d = toRestaurantDetail(
    {
      ...bare,
      avatarUrl: 'https://cdn.example/a.jpg',
      diemTrungBinh: 8.4,
      reviewsCount: 12,
      openingTime: '07:00 - 21:30',
      contactPhone: '0901',
      tags: 'Món Việt, Phở',
      status: 'closed',
      urlGoc: '/ho-chi-minh/quan-that',
    },
    [{ _id: 'm1', name: 'Phở', price: 45000, image: 'https://cdn.example/m.jpg' }],
    [{ _id: 'v1', userName: 'An', diemReview: 4, createdAt: '2026-12-01T00:00:00Z', noiDung: 'Ngon', aiSentimentLabel: 'POSITIVE' }],
  );
  it('ảnh, điểm thang 10 quy về 5, số review', () => {
    assert.equal(d.coverImage, 'https://cdn.example/a.jpg');
    assert.equal(d.rating, 4.2);
    assert.equal(d.reviewCount, 12);
  });
  it('giờ mở cửa, điện thoại, tag, trạng thái, link gốc', () => {
    assert.deepEqual([d.openTime, d.closeTime], ['07:00', '21:30']);
    assert.equal(d.phone, '0901');
    assert.deepEqual(d.cuisineTypes, ['Món Việt', 'Phở']);
    assert.equal(d.status, 'closed');
    assert.equal(d.shopeeUrl, 'https://shopeefood.vn/ho-chi-minh/quan-that');
  });
  it('review giữ điểm, ngày và nhãn cảm xúc', () => {
    assert.equal(d.reviews[0].rating, 4);
    assert.notEqual(d.reviews[0].date, '');
    assert.equal(d.reviews[0].aiSentimentLabel, 'POSITIVE');
    assert.equal(d.menu[0].image, 'https://cdn.example/m.jpg');
  });
});

describe('helpers', () => {
  it('parseOpeningHours chỉ nhận dạng "HH:MM - HH:MM"', () => {
    assert.deepEqual(parseOpeningHours('8:00 – 22:00'), ['8:00', '22:00']);
    assert.deepEqual(parseOpeningHours('Đang cập nhật'), [null, null]);
    assert.deepEqual(parseOpeningHours(undefined), [null, null]);
  });
  it('reviewRating bỏ qua giá trị ngoài 1..5', () => {
    assert.equal(reviewRating(undefined, 0, 7, '3'), 3);
    assert.equal(reviewRating(), null);
  });
  it('averageReviewRating bỏ qua review không có điểm; không có điểm nào -> null', () => {
    assert.equal(averageReviewRating([{ rating: 4 }, { rating: null }, { rating: 5 }]), 4.5);
    assert.equal(averageReviewRating([{ rating: null }]), null);
    assert.equal(averageReviewRating([]), null);
  });
  it('summarizeSentiment chỉ tính review có nhãn, không suy từ số sao', () => {
    assert.equal(summarizeSentiment([{ aiSentimentLabel: null }, {}]), null);
    assert.deepEqual(
      summarizeSentiment([
        { aiSentimentLabel: 'POSITIVE' },
        { aiSentimentLabel: 'LABEL_0' },
        { aiSentimentLabel: 'neutral' },
        { aiSentimentLabel: 'POSITIVE' },
        { aiSentimentLabel: null },
      ]),
      { labelled: 4, total: 5, positivePercent: 50, neutralPercent: 25, negativePercent: 25 },
    );
  });
});
