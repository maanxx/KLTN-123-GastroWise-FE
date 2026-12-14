import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';

import { metadata } from '../../../../app/(main)/profile/taste-dna/page';
import {
  DEFAULT_PROFILE,
  SEEDED_PROFILE,
} from '../../../../lib/api/__tests__/fixtures/tasteDnaPayloads';
import { TasteDnaApiError } from '../../../../lib/api/tasteDna.api';
import { tasteDnaQueryKeys } from '../../../../lib/api/tasteDnaQueries';
import { ROUTES } from '../../../../lib/constants/routes';
import { tasteDnaProfileSchema } from '../../../../lib/validation/schemas/tasteDna.schema';
import { TasteDnaLoadError, TasteDnaSettings } from '../TasteDnaSettings';
import { TasteQuiz } from '../TasteQuiz';

/**
 * Render bằng React thật phía server (không cần DOM, không gửi request):
 * kiểm từng trạng thái của trang từ dữ liệu trong cache React Query.
 * Thao tác bấm (lưu, quiz) được kiểm bằng E2E trình duyệt; logic lưu ở taste-dna-api.test.ts.
 */

function render(client: QueryClient, enabled = true): string {
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <TasteDnaSettings enabled={enabled} />
    </QueryClientProvider>,
  );
}

/** Nút submit (thứ tự thuộc tính không cố định): trả về thẻ mở và nội dung. */
function submitButton(markup: string): { tag: string; text: string } {
  const match = markup.match(/(<button[^>]*type="submit"[^>]*>)([\s\S]*?)<\/button>/);
  assert.ok(match, 'có nút submit');
  return { tag: match[1], text: match[2].replace(/<[^>]+>/g, '') };
}

function clientWith(profile: unknown): QueryClient {
  const client = new QueryClient();
  client.setQueryData(tasteDnaQueryKeys.mine(), tasteDnaProfileSchema.parse(profile));
  return client;
}

describe('/profile/taste-dna: điều hướng', () => {
  const root = process.cwd();
  const navbar = readFileSync(path.join(root, 'src/components/layout/Navbar.tsx'), 'utf8');

  it('route riêng, khác wizard Tạo lộ trình', () => {
    assert.equal(ROUTES.TASTE_DNA, '/profile/taste-dna');
    assert.notEqual(ROUTES.TASTE_DNA, ROUTES.PREFERENCES);
    assert.equal(ROUTES.PREFERENCES, '/preferences');
    assert.ok(existsSync(path.join(root, 'src/app/(main)/profile/taste-dna/page.tsx')));
    assert.equal(metadata.title, 'Thiết lập khẩu vị');
  });

  it('Navbar: "Thiết lập khẩu vị AI" → ROUTES.TASTE_DNA; nút Tạo lộ trình vẫn → ROUTES.PREFERENCES', () => {
    const tasteLink = navbar.match(/<Link\s+href=\{([^}]+)\}[^>]*>(?:(?!<\/Link>)[\s\S])*Thiết lập khẩu vị AI/);
    assert.ok(tasteLink, 'tìm thấy link Thiết lập khẩu vị AI');
    assert.equal(tasteLink[1], 'ROUTES.TASTE_DNA');

    const ctaLink = navbar.match(/<Link\s+href=\{([^}]+)\}>\s*<Button[^>]*>\s*\{t\('navbar\.create_itinerary'\)\}/);
    assert.ok(ctaLink, 'tìm thấy nút Tạo lộ trình');
    assert.equal(ctaLink[1], 'ROUTES.PREFERENCES');
    assert.equal((navbar.match(/ROUTES\.PREFERENCES/g) ?? []).length, 1, 'chỉ còn nút Tạo lộ trình dùng /preferences');
  });

  it('các lối vào Tạo lộ trình khác không đổi', () => {
    const hero = readFileSync(path.join(root, 'src/components/features/landing/HeroSection.tsx'), 'utf8');
    const itinerary = readFileSync(path.join(root, 'src/app/(main)/itinerary/page.tsx'), 'utf8');
    assert.match(hero, /<Link href=\{ROUTES\.PREFERENCES\}>/);
    assert.match(itinerary, /<Link href=\{ROUTES\.PREFERENCES\}>/);
  });
});

describe('/profile/taste-dna: trạng thái trang', () => {
  it('chưa xác nhận đăng nhập / đang tải: hiện trạng thái tải, chưa có form', () => {
    const markup = render(new QueryClient(), false);
    assert.match(markup, /Đang tải hồ sơ khẩu vị\.\.\./);
    assert.match(markup, /role="status"/);
    assert.doesNotMatch(markup, /Lưu khẩu vị/);
  });

  it('user mới (hồ sơ mặc định BE vừa tạo): báo "chưa thiết lập", mời làm quiz, số lấy từ BE', () => {
    const markup = render(clientWith(DEFAULT_PROFILE));
    assert.match(markup, /data-testid="taste-empty-state"/);
    assert.match(markup, /Bạn chưa thiết lập khẩu vị/);
    assert.match(markup, /Làm quiz nhanh/);
    assert.match(markup, /Độ tin cậy hồ sơ \(hệ thống tính\): <strong>30%<\/strong>/);
    assert.match(markup, /0 lượt tương tác/);
    for (const key of ['spicy', 'sweet', 'sour', 'salty', 'umami', 'bitter']) {
      assert.match(markup, new RegExp(`data-testid="taste-value-${key}">50%`));
    }
    // "Món Việt" (mặc định BE) không nằm trong gợi ý nhưng vẫn hiện và được giữ.
    assert.match(markup, /Món Việt<button[^>]*aria-label="Bỏ &quot;Món Việt&quot;"/);
    assert.match(markup, /Chưa có thay đổi\./);
    const save = submitButton(markup);
    assert.match(save.tag, /disabled=""/, 'chưa đổi gì thì không bấm Lưu được');
    assert.equal(save.text, 'Lưu khẩu vị');
  });

  it('user đã có Taste DNA (demo seed): hiển thị đúng dữ liệu, không báo "chưa thiết lập"', () => {
    const markup = render(clientWith(SEEDED_PROFILE));
    assert.doesNotMatch(markup, /taste-empty-state/);
    assert.match(markup, /<strong>85%<\/strong>/);
    assert.match(markup, /5 lượt tương tác/);
    assert.match(markup, /data-testid="taste-value-spicy">30%/);
    assert.match(markup, /data-testid="taste-value-umami">70%/);
    assert.match(markup, /vegetarian/);
    assert.match(markup, /Món Chay/);
    assert.match(markup, /role="radio" aria-checked="true"[^>]*>Bình dân/);
    assert.match(markup, /Làm quiz khẩu vị/);
  });

  it('không có số "độ khớp" tự đặt; có cảnh báo dị ứng trung thực', () => {
    const markup = render(clientWith(SEEDED_PROFILE));
    assert.doesNotMatch(markup, /98%|Độ Khớp AI|Rất chính xác/);
    assert.match(markup, /hiện chưa dùng để tự lọc món/);
  });

  it('GET lỗi: hiện thông báo lỗi và nút Thử lại, không có form hay số liệu', () => {
    // Trạng thái SAU khi GET đã lỗi (không tự thử lại khi mount, để thấy đúng màn hình lỗi).
    const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
    const query = client.getQueryCache().build(client, { queryKey: tasteDnaQueryKeys.mine() });
    query.setState({
      ...query.state,
      status: 'error',
      error: new TasteDnaApiError('server_error', 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.', 500),
      errorUpdatedAt: Date.now(),
      fetchStatus: 'idle',
    });
    const markup = render(client);
    assert.match(markup, /Không tải được hồ sơ khẩu vị/);
    assert.match(markup, /Máy chủ đang gặp sự cố/);
    assert.match(markup, /Thử lại/);
    assert.doesNotMatch(markup, /Lưu khẩu vị/);
  });

  it('TasteDnaLoadError là role="alert"', () => {
    const markup = renderToStaticMarkup(
      <TasteDnaLoadError message="Không kết nối được máy chủ." onRetry={() => {}} isRetrying={false} />,
    );
    assert.match(markup, /role="alert"/);
    assert.match(markup, /Không kết nối được máy chủ\./);
  });
});

describe('Quiz khẩu vị', () => {
  const profile = tasteDnaProfileSchema.parse(SEEDED_PROFILE);

  it('3 câu bắt buộc; chưa trả lời thì không gửi được; điền sẵn dữ liệu hiện có', () => {
    const markup = renderToStaticMarkup(
      <TasteQuiz profile={profile} isSubmitting={false} hasUnsavedEdits={false} onSubmit={() => {}} onCancel={() => {}} />,
    );
    assert.match(markup, /1\. Bạn ăn cay ở mức nào\?/);
    assert.match(markup, /2\. Bạn thích đồ ngọt tới đâu\?/);
    assert.match(markup, /3\. Bạn chuộng vị thanh đạm hay đậm đà\?/);
    const submit = submitButton(markup);
    assert.match(submit.tag, /disabled=""/);
    assert.equal(submit.text, 'Trả lời đủ 3 câu để gửi');
    assert.match(markup, /Các mức Chua, Mặn, Đắng giữ nguyên/);
    assert.match(markup, /vegetarian/);
    assert.doesNotMatch(markup, /thay đổi chưa lưu/);
  });

  it('có thay đổi chưa lưu ở form chỉnh tay → cảnh báo quiz sẽ bỏ các thay đổi đó', () => {
    const markup = renderToStaticMarkup(
      <TasteQuiz profile={profile} isSubmitting={false} hasUnsavedEdits onSubmit={() => {}} onCancel={() => {}} />,
    );
    assert.match(markup, /Bạn đang có thay đổi chưa lưu/);
  });
});
