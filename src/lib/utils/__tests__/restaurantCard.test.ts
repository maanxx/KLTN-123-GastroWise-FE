import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  formatPriceRange,
  parseRestaurantTags,
  resolveDisplayRating,
  resolveRestaurantStatus,
  selectDisplayTags,
} from '../restaurantCard';

// Định dạng kỳ vọng tính bằng chính Intl (tránh phụ thuộc ký tự khoảng trắng của từng phiên bản ICU).
const vnd = (n: number) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
const num = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(n);

describe('parseRestaurantTags', () => {
  it('tách chuỗi Core DTO "a, b, c"', () => {
    assert.deepEqual(parseRestaurantTags('Món Việt, Phở, Ăn Sáng'), ['Món Việt', 'Phở', 'Ăn Sáng']);
  });

  it('đọc mảng của store favorites local (phần tử có dấu phẩy)', () => {
    assert.deepEqual(parseRestaurantTags(['Món Việt, Phở', 'Ăn Sáng']), [
      'Món Việt',
      'Phở',
      'Ăn Sáng',
    ]);
  });

  it('bỏ phần rỗng và tag trùng không phân biệt hoa thường, giữ lần đầu', () => {
    assert.deepEqual(parseRestaurantTags('ĐỒ CHAY, , đồ chay,Phở ,phở'), ['ĐỒ CHAY', 'Phở']);
  });

  it('không có tags thì trả mảng rỗng (không tự thêm "Nhà hàng")', () => {
    assert.deepEqual(parseRestaurantTags(undefined), []);
    assert.deepEqual(parseRestaurantTags(null), []);
    assert.deepEqual(parseRestaurantTags(''), []);
    assert.deepEqual(parseRestaurantTags(42), []);
  });

  it('không sửa input gốc', () => {
    const input = ['A, B', 'C'];
    parseRestaurantTags(input);
    assert.deepEqual(input, ['A, B', 'C']);
  });
});

describe('selectDisplayTags', () => {
  const many = ['Món Việt', 'Phở', 'Ăn Sáng', 'Bún', 'Món Nước', 'Giao nhanh'];

  it('hiển thị tối đa 3 tag, phần còn lại vào hidden (+N)', () => {
    const r = selectDisplayTags(many);
    assert.deepEqual(r.visible, ['Món Việt', 'Phở', 'Ăn Sáng']);
    assert.deepEqual(r.hidden, ['Bún', 'Món Nước', 'Giao nhanh']);
  });

  it('ít hơn hoặc bằng 3 tag thì không có hidden', () => {
    const r = selectDisplayTags(['Món Việt', 'Phở']);
    assert.deepEqual(r.visible, ['Món Việt', 'Phở']);
    assert.deepEqual(r.hidden, []);
  });

  it('tag trùng bộ lọc đang chọn được đưa lên đầu', () => {
    const r = selectDisplayTags(many, { priorityTags: ['món nước'] });
    assert.deepEqual(r.visible, ['Món Nước', 'Món Việt', 'Phở']);
    assert.equal(r.hidden.length, 3);
  });

  it('tag chung chung xếp sau nhưng không bị bỏ', () => {
    const r = selectDisplayTags(['ĐỒ ĂN', 'Nhà hàng', 'Sushi', 'Món Nhật']);
    assert.deepEqual(r.visible, ['Sushi', 'Món Nhật', 'ĐỒ ĂN']);
    assert.deepEqual(r.hidden, ['Nhà hàng']);
  });

  it('tổng visible + hidden luôn bằng số tag đầu vào', () => {
    const r = selectDisplayTags(many, { maxVisible: 2 });
    assert.equal(r.visible.length + r.hidden.length, many.length);
  });
});

describe('resolveRestaurantStatus', () => {
  it('nhận đúng 3 trạng thái của schema Core', () => {
    assert.equal(resolveRestaurantStatus('open'), 'open');
    assert.equal(resolveRestaurantStatus('closed'), 'closed');
    assert.equal(resolveRestaurantStatus(' Pending '), 'pending');
  });

  it('thiếu hoặc rỗng thì null (không suy ra open)', () => {
    assert.equal(resolveRestaurantStatus(undefined), null);
    assert.equal(resolveRestaurantStatus(null), null);
    assert.equal(resolveRestaurantStatus(''), null);
    assert.equal(resolveRestaurantStatus('   '), null);
  });

  it('giá trị lạ hoặc sai kiểu thì null (không hiển thị nhãn)', () => {
    assert.equal(resolveRestaurantStatus('archived'), null);
    assert.equal(resolveRestaurantStatus('opened'), null);
    assert.equal(resolveRestaurantStatus(1), null);
    assert.equal(resolveRestaurantStatus(true), null);
    assert.equal(resolveRestaurantStatus({ status: 'open' }), null);
  });
});

describe('resolveDisplayRating', () => {
  it('lấy giá trị hợp lệ đầu tiên', () => {
    assert.equal(resolveDisplayRating(undefined, 4.2), 4.2);
    assert.equal(resolveDisplayRating('4.5', 3), 4.5);
  });

  it('thang 10 được chia đôi như card cũ', () => {
    assert.equal(resolveDisplayRating(8.6), 4.3);
  });

  it('không có điểm hợp lệ thì null (không render "0")', () => {
    assert.equal(resolveDisplayRating(0, null, undefined), null);
    assert.equal(resolveDisplayRating('abc'), null);
  });
});

describe('formatPriceRange', () => {
  it('chuẩn hoá khoảng giá dạng "30.000đ - 150.000đ"', () => {
    assert.equal(formatPriceRange('30.000đ - 150.000đ'), `${num(30000)} – ${vnd(150000)}`);
  });

  it('chấp nhận dấu phẩy và hậu tố k', () => {
    assert.equal(formatPriceRange('30,000 - 150,000'), `${num(30000)} – ${vnd(150000)}`);
    assert.equal(formatPriceRange('30k-80k'), `${num(30000)} – ${vnd(80000)}`);
  });

  it('một mức giá hoặc hai mức bằng nhau', () => {
    assert.equal(formatPriceRange('50.000đ'), vnd(50000));
    assert.equal(formatPriceRange(45000), vnd(45000));
    assert.equal(formatPriceRange('50k - 50k'), vnd(50000));
  });

  it('không đọc chắc chắn được thì trả nguyên văn, không đoán', () => {
    assert.equal(formatPriceRange('Liên hệ'), 'Liên hệ');
    assert.equal(formatPriceRange('1,5 triệu'), '1,5 triệu');
    assert.equal(formatPriceRange('200.000 - 100.000'), '200.000 - 100.000');
  });

  it('rỗng hoặc sai kiểu thì null', () => {
    assert.equal(formatPriceRange(''), null);
    assert.equal(formatPriceRange('   '), null);
    assert.equal(formatPriceRange(undefined), null);
    assert.equal(formatPriceRange(0), null);
  });
});
