import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';

import AiNutriPage from '../../../../app/(main)/ai-nutri/page';
import { DISH_LIST } from '../../../../lib/api/__tests__/fixtures/nutritionPayloads';
import { nutritionQueryKeys } from '../../../../lib/api/nutritionQueries';
import { dishListResponseSchema } from '../../../../lib/validation/schemas/nutrition.schema';

/**
 * Trang `/ai-nutri`: luồng nhận diện ảnh (nghiệp vụ A) giữ nguyên ở trên,
 * section Tra cứu dinh dưỡng (nghiệp vụ B) nằm bên dưới.
 */

function renderPage(client: QueryClient): string {
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AiNutriPage />
    </QueryClientProvider>,
  );
}

describe('/ai-nutri', () => {
  it('giữ nguyên phần nhận diện ảnh và thêm section dinh dưỡng bên dưới', () => {
    const markup = renderPage(new QueryClient());

    // Nghiệp vụ A: tiêu đề, vùng tải ảnh, input file, trạng thái chưa chọn ảnh.
    const imageFlow = [
      'AI Smart Food Camera &amp; NutriAnalyzer',
      'Tải lên ảnh đĩa ăn',
      'Chọn ảnh thực tế',
      'Chưa chọn ảnh phân tích',
    ];
    for (const part of imageFlow) assert.ok(markup.includes(part), part);
    assert.match(markup, /<input type="file"[^>]*accept="image\/jpeg,image\/png,image\/webp"/);

    // Nghiệp vụ B: section riêng, đặt sau toàn bộ phần ảnh.
    const nutritionHeading = markup.indexOf('Tra cứu dinh dưỡng món ăn');
    assert.ok(nutritionHeading > markup.indexOf('Chưa chọn ảnh phân tích'));
    assert.match(markup, /id="tra-cuu-dinh-duong"/);
    assert.match(markup, /Đang tải danh sách món\.\.\./);
  });

  it('có dữ liệu danh sách: hiển thị món, chưa chọn món nào', () => {
    const client = new QueryClient();
    client.setQueryData(nutritionQueryKeys.dishList(), dishListResponseSchema.parse(DISH_LIST));
    const markup = renderPage(client);
    assert.match(markup, /Phở bò/);
    assert.match(markup, /Gỏi cuốn tôm thịt/);
    assert.match(markup, /Chưa chọn món/);
    assert.match(markup, /Lưu ý chung cho mọi món/);
  });
});
