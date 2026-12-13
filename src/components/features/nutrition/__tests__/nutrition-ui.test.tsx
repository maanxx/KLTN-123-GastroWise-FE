import type { ReactElement } from 'react';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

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
  SYNTHETIC_OFFICIAL_PORTION_SIZE_S,
} from '../../../../lib/api/__tests__/fixtures/nutritionPayloads';
import { buildNutritionError, type NutritionErrorKind } from '../../../../lib/api/nutritionErrors';
import { getMentionedIngredients } from '../../../../lib/utils/nutritionDisplay';
import {
  dishListResponseSchema,
  dishResponseSchema,
  ingredientResponseSchema,
  portionResponseSchema,
} from '../../../../lib/validation/schemas/nutrition.schema';
import { DataQualityBadge } from '../DataQualityBadge';
import {
  INCOMPLETE_INGREDIENTS_TITLE,
  IngredientDetailView,
  IngredientMentions,
} from '../Ingredients';
import { NutritionDishDetail } from '../NutritionDishDetail';
import { NutritionDishList } from '../NutritionDishList';
import { NutritionErrorState, NutritionLoadingState } from '../NutritionStatus';
import { OfficialNutritionPanel } from '../OfficialNutritionPanel';
import { PortionForm } from '../PortionForm';
import { PortionResultView } from '../PortionResultView';
import { ReferenceValuesPanel, ReferenceValuesSection } from '../ReferenceValues';
import { BlockersPanel } from '../TranslatedMessages';

/** Trạng thái giao diện, render bằng React thật (SSR) rồi đọc chữ hiển thị. */

const noop = () => undefined;

function html(element: ReactElement): string {
  return renderToStaticMarkup(element);
}

/** Chữ người dùng nhìn thấy (bỏ thẻ, giải mã entity cơ bản). */
function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

const list = dishListResponseSchema.parse(DISH_LIST);
const pho = dishResponseSchema.parse(DISH_PHO_BO);
const phoWithReference = dishResponseSchema.parse(DISH_PHO_BO_WITH_REFERENCE);
const botChien = dishResponseSchema.parse(DISH_BOT_CHIEN);
const botChienWithReference = dishResponseSchema.parse(DISH_BOT_CHIEN_WITH_REFERENCE);
const official = dishResponseSchema.parse(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN);

/** Món chính thức giả lập có `egg_raw` ở 2 dòng công thức (AI không cấm nguyên liệu lặp). */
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

/** Số FNDDS của phở (77 kcal, 5,81 g đạm...) và vài tích giả định theo khẩu phần. */
const PHO_REFERENCE_NUMBERS = [/77 kcal/, /5,81/, /3,33/];
const COMPUTED_FROM_REFERENCE = [/188,65/, /269,5/, /14,23/];

describe('Danh sách món', () => {
  it('hiển thị đủ 5 món thật với nhãn mức dữ liệu, không có số liệu', () => {
    const markup = html(
      <NutritionDishList dishes={list.dishes} selectedKey="pho_bo" onSelect={noop} />,
    );
    const shown = text(markup);
    for (const name of [
      'Phở bò',
      'Bánh mì thịt',
      'Bún thịt nướng',
      'Gỏi cuốn tôm thịt',
      'Bột chiên',
    ]) {
      assert.ok(shown.includes(name), name);
    }
    assert.equal(shown.match(/Chỉ có tham chiếu/g)?.length, 2);
    assert.equal(shown.match(/Chưa có dữ liệu(?! chính thức)/g)?.length, 3);
    assert.match(shown, /Chưa có dữ liệu chính thức: 4 lý do/);
    assert.doesNotMatch(shown, /kcal/);
    assert.equal(markup.match(/aria-pressed="true"/g)?.length, 1);
  });

  it('danh sách rỗng', () => {
    assert.match(
      text(html(<NutritionDishList dishes={[]} selectedKey={null} onSelect={noop} />)),
      /Chưa có món ăn nào/,
    );
  });

  it('nhãn mức dữ liệu', () => {
    assert.match(text(html(<DataQualityBadge quality="recipe_derived" />)), /Dữ liệu chính thức/);
    assert.match(text(html(<DataQualityBadge quality="reference_proxy" />)), /Chỉ có tham chiếu/);
    assert.match(text(html(<DataQualityBadge quality="no_data" />)), /Chưa có dữ liệu/);
  });
});

describe('Dữ liệu chính thức', () => {
  it('món bị chặn: "Chưa có dữ liệu dinh dưỡng chính thức", không có bảng số', () => {
    const markup = html(<OfficialNutritionPanel dish={phoWithReference} />);
    assert.match(text(markup), /Chưa có dữ liệu dinh dưỡng chính thức/);
    assert.doesNotMatch(markup, /<table/);
    for (const pattern of PHO_REFERENCE_NUMBERS) assert.doesNotMatch(text(markup), pattern);
  });

  it('món chính thức (giả lập): đúng số AI trả, 0 thật vẫn là 0', () => {
    const shown = text(html(<OfficialNutritionPanel dish={official} />));
    assert.match(shown, /Dữ liệu dinh dưỡng chính thức/);
    assert.match(shown, /Năng lượng 237,5 kcal/);
    assert.match(shown, /Một khẩu phần chuẩn \(300 g\)/);
    assert.match(shown, /Năng lượng 712,5 kcal/);
    assert.match(shown, /Tổng khối lượng công thức đã cân: 200 g/);
    assert.match(shown, /water 50 g 0 kcal 0 g 0 g 0 g/);
    assert.match(shown, /Chưa áp dụng hệ số hao hụt khi nấu/);
  });

  it('R1: nguyên liệu lặp ở 2 dòng công thức: 2 hàng với đúng số AI trả, đánh số dòng, không cộng gộp', () => {
    const repeated = dishResponseSchema.parse(officialDishWithRepeatedEgg());
    const markup = html(<OfficialNutritionPanel dish={repeated} />);
    const shown = text(markup);
    const contributionRows = markup.match(/<th scope="row" class="[^"]*font-mono[^"]*"/g) ?? [];
    assert.equal(contributionRows.length, repeated.nutrition.contributions.length);
    assert.match(shown, /egg_raw dòng 1\/2 trong công thức 50 g 75 kcal 6 g 0,5 g 5 g/);
    assert.match(shown, /egg_raw dòng 2\/2 trong công thức 20 g 30 kcal 2,4 g 0,2 g 2 g/);
    assert.match(shown, /rice_flour 100 g/);
    assert.doesNotMatch(shown, /rice_flour dòng/);
    assert.doesNotMatch(shown, /70 g|105 kcal/);
  });

  it('chỉ số null trong món chính thức hiển thị "Chưa có", không thành 0', () => {
    const copy = JSON.parse(JSON.stringify(SYNTHETIC_OFFICIAL_DISH_BOT_CHIEN));
    copy.nutrition.per_100g.fat_g = null;
    const shown = text(html(<OfficialNutritionPanel dish={dishResponseSchema.parse(copy)} />));
    assert.match(shown, /Trên 100 g món ăn .*Chất béo Chưa có/);
    assert.doesNotMatch(shown, /Trên 100 g món ăn .*Chất béo 0 g Một khẩu phần/);
  });
});

describe('Blockers', () => {
  it('dịch sang tiếng Việt, có mục xem nguyên văn tiếng Anh', () => {
    const markup = html(<BlockersPanel blockers={pho.nutrition.blockers} />);
    const shown = text(markup);
    assert.match(shown, /Lý do chưa có dữ liệu chính thức/);
    assert.match(shown, /Công thức của nhóm chưa được cân định lượng\./);
    assert.match(shown, /Nguyên liệu "beef_broth": chỉ đối chiếu được với một thực phẩm khác/);
    assert.match(markup, /<details/);
    assert.match(shown, /Xem nội dung gốc \(tiếng Anh\)/);
    for (const blocker of pho.nutrition.blockers) assert.ok(shown.includes(blocker), blocker);
  });

  it('blocker lạ giữ nguyên văn; không có blocker thì không render', () => {
    const shown = text(html(<BlockersPanel blockers={['new upstream reason']} />));
    assert.match(shown, /new upstream reason \(nguyên văn, chưa có bản dịch\)/);
    assert.equal(html(<BlockersPanel blockers={[]} />), '');
  });
});

describe('Giá trị tham chiếu FNDDS (Q169b)', () => {
  const sectionProps = { onShow: noop, onHide: noop, onRetry: noop };

  it('món không có tham chiếu: không có nút', () => {
    assert.equal(
      html(
        <ReferenceValuesSection
          hasReferences={false}
          state={{ status: 'hidden' }}
          {...sectionProps}
        />,
      ),
      '',
    );
  });

  it('chưa bấm: chỉ có nút, chưa có số nào', () => {
    const shown = text(
      html(<ReferenceValuesSection hasReferences state={{ status: 'hidden' }} {...sectionProps} />),
    );
    assert.match(shown, /Xem giá trị tham chiếu FNDDS/);
    assert.match(shown, /không phải dữ liệu dinh dưỡng chính thức/);
    for (const pattern of PHO_REFERENCE_NUMBERS) assert.doesNotMatch(shown, pattern);
  });

  it('đang tải và lỗi', () => {
    assert.match(
      text(
        html(
          <ReferenceValuesSection
            hasReferences
            state={{ status: 'loading', slow: true }}
            {...sectionProps}
          />,
        ),
      ),
      /Đang tải giá trị tham chiếu FNDDS.*khởi động lại/,
    );
    const error = buildNutritionError('service_unavailable', 'dish');
    const shown = text(
      html(
        <ReferenceValuesSection
          hasReferences
          state={{ status: 'error', error }}
          {...sectionProps}
        />,
      ),
    );
    assert.match(shown, /Dịch vụ dinh dưỡng tạm thời không khả dụng/);
    assert.match(shown, /Thử lại/);
    assert.match(shown, /Ẩn tham chiếu/);
  });

  it('đã tải: nhãn THAM CHIẾU, reference_notice nguyên văn, số của bản ghi, không quy đổi khẩu phần', () => {
    const markup = html(
      <ReferenceValuesSection
        hasReferences
        state={{ status: 'ready', dish: phoWithReference }}
        {...sectionProps}
      />,
    );
    const shown = text(markup);
    assert.match(shown, /THAM CHIẾU — KHÔNG PHẢI DỮ LIỆU CHÍNH THỨC/);
    assert.ok(shown.includes(phoWithReference.reference_notice ?? '<missing>'));
    assert.match(shown, /Soup, pho, with meat/);
    assert.match(shown, /Trên 100 g của bản ghi tham chiếu \(không phải của món\)/);
    for (const pattern of PHO_REFERENCE_NUMBERS) assert.match(shown, pattern);
    assert.match(shown, /1 cup = 245 g/);
    assert.match(shown, /chỉ là khối lượng, không phải dinh dưỡng/);
    for (const pattern of COMPUTED_FROM_REFERENCE) assert.doesNotMatch(shown, pattern);
    assert.match(markup, /href="https:\/\/fdc\.nal\.usda\.gov\/"/);
    assert.match(markup, /rel="noopener noreferrer"/);
  });

  it('món có yêu cầu nhưng không có số tham chiếu: thông báo, không có số', () => {
    const shown = text(html(<ReferenceValuesPanel dish={botChienWithReference} onHide={noop} />));
    assert.match(shown, /không có giá trị tham chiếu FNDDS để hiển thị/);
    assert.doesNotMatch(shown, /kcal/);
  });

  it('link nguồn không phải https thì không render', () => {
    const copy = JSON.parse(JSON.stringify(DISH_PHO_BO_WITH_REFERENCE));
    copy.nutrition.references[0].source.url = 'javascript:alert(1)';
    const markup = html(
      <ReferenceValuesPanel dish={dishResponseSchema.parse(copy)} onHide={noop} />,
    );
    assert.doesNotMatch(markup, /href=/);
  });
});

describe('Khẩu phần', () => {
  it('món không chính thức: chưa có số, lý do đã dịch, không dùng FNDDS', () => {
    const markup = html(
      <PortionResultView result={portionResponseSchema.parse(PORTION_PHO_BO_GRAMS)} />,
    );
    const shown = text(markup);
    assert.match(shown, /Chưa có số chính thức cho khẩu phần này/);
    assert.match(shown, /Khẩu phần: 350 g/);
    assert.match(
      shown,
      /Món ăn chưa có dữ liệu chính thức \(chỉ có tham chiếu\) nên chưa có số cho khẩu phần\./,
    );
    assert.match(shown, /kể cả từ giá trị tham chiếu FNDDS/);
    assert.doesNotMatch(markup, /<table/);
    for (const pattern of [...PHO_REFERENCE_NUMBERS, ...COMPUTED_FROM_REFERENCE]) {
      assert.doesNotMatch(shown, pattern);
    }
  });

  it('món chính thức (giả lập): đúng số AI trả cho 150 g', () => {
    const shown = text(
      html(
        <PortionResultView
          result={portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_GRAMS)}
        />,
      ),
    );
    assert.match(shown, /Dinh dưỡng chính thức cho khẩu phần/);
    assert.match(shown, /Khẩu phần: 150 g · Khối lượng: 150 g · Theo số gram bạn nhập/);
    assert.match(shown, /Năng lượng 356,25 kcal/);
    assert.match(shown, /Tinh bột \(carbohydrate\) 60,375 g/);
  });

  it('món chính thức nhưng cỡ S / số phần chưa có khối lượng cân: không có số', () => {
    const sizeS = text(
      html(
        <PortionResultView
          result={portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_SIZE_S)}
        />,
      ),
    );
    assert.match(sizeS, /Chưa có số chính thức cho khẩu phần này/);
    assert.match(sizeS, /Chưa có khối lượng đã cân cho cỡ S\./);
    assert.doesNotMatch(sizeS, /kcal/);

    const count = text(
      html(
        <PortionResultView
          result={portionResponseSchema.parse(SYNTHETIC_OFFICIAL_PORTION_COUNT)}
        />,
      ),
    );
    assert.match(count, /Khẩu phần: 2 phần/);
    assert.match(count, /Chưa có khối lượng đã cân cho mỗi phần của món này\./);
  });

  it('form khẩu phần: 3 cách nhập, nút gửi, khoá khi đang chờ 429', () => {
    const shown = text(
      html(<PortionForm onSubmit={noop} isSubmitting={false} disabledReason={null} />),
    );
    assert.match(shown, /Theo số gram.*Theo cỡ \(S, M, L\).*Theo số phần/);
    assert.match(shown, /Số gram/);
    assert.match(shown, /tối đa 5\.000 g/);
    // R2: helper text nói rõ cùng quy ước với parser (vi-VN).
    assert.match(
      shown,
      /Dấu phẩy là phần thập phân \(350,5\), dấu chấm ngăn cách hàng nghìn \(1\.500 = 1500 g\)/,
    );
    assert.match(
      html(<PortionForm onSubmit={noop} isSubmitting={false} disabledReason={null} />),
      /placeholder="Ví dụ: 350 hoặc 350,5"/,
    );
    assert.match(shown, /Xem dinh dưỡng cho khẩu phần/);

    const locked = html(
      <PortionForm
        onSubmit={noop}
        isSubmitting={false}
        disabledReason="Có thể gửi lại sau 20 giây."
      />,
    );
    assert.match(text(locked), /Có thể gửi lại sau 20 giây\./);
    const submitTag = /<button[^>]*type="submit"[^>]*>/.exec(locked)?.[0] ?? '';
    assert.match(submitTag, /disabled=""/);
  });
});

describe('Nguyên liệu (Q170)', () => {
  it('món bị chặn: tiêu đề "Nguyên liệu được nhắc tới (không đầy đủ)"', () => {
    const shown = text(
      html(
        <IngredientMentions
          ingredients={getMentionedIngredients(pho.nutrition, pho.official)}
          matchNotes={pho.nutrition.match_notes}
          selectedId={null}
          onToggle={noop}
        />,
      ),
    );
    assert.ok(shown.includes(INCOMPLETE_INGREDIENTS_TITLE));
    assert.match(shown, /Nguyên liệu được nhắc tới \(không đầy đủ\)/);
    assert.match(shown, /GastroWise không tự bổ sung nguyên liệu/);
    assert.match(shown, /beef_broth/);
    assert.match(shown, /chili_red_raw/);
  });

  it('món chính thức: danh sách đầy đủ, không ghi "không đầy đủ"', () => {
    const shown = text(
      html(
        <IngredientMentions
          ingredients={getMentionedIngredients(official.nutrition, official.official)}
          matchNotes={official.nutrition.match_notes}
          selectedId={null}
          onToggle={noop}
        />,
      ),
    );
    assert.match(shown, /Nguyên liệu trong công thức/);
    assert.doesNotMatch(shown, /không đầy đủ/);
  });

  it('R1: nguyên liệu lặp trong công thức chính thức chỉ hiện một mục', () => {
    const repeated = dishResponseSchema.parse(officialDishWithRepeatedEgg());
    const markup = html(
      <IngredientMentions
        ingredients={getMentionedIngredients(repeated.nutrition, repeated.official)}
        matchNotes={repeated.nutrition.match_notes}
        selectedId="egg_raw"
        onToggle={noop}
      />,
    );
    assert.equal((markup.match(/<li /g) ?? []).length, 3);
    assert.equal((text(markup).match(/egg_raw/g) ?? []).length, 1);
    assert.equal((markup.match(/aria-expanded="true"/g) ?? []).length, 1);
  });

  it('chi tiết nguyên liệu: proxy không có số; official có số', () => {
    const oil = text(
      html(
        <IngredientDetailView response={ingredientResponseSchema.parse(INGREDIENT_COOKING_OIL)} />,
      ),
    );
    assert.match(oil, /Chưa có số liệu chính thức cho nguyên liệu này/);
    assert.match(oil, /Thực phẩm khác dùng tạm \(proxy\)/);
    assert.match(oil, /Nguyên liệu "cooking_oil": chỉ đối chiếu được/);
    assert.doesNotMatch(oil, /kcal/);

    const onion = text(
      html(
        <IngredientDetailView response={ingredientResponseSchema.parse(INGREDIENT_ONION_RAW)} />,
      ),
    );
    assert.match(onion, /Hành tây/);
    assert.match(onion, /Dữ liệu chính thức của nguyên liệu, trên 100 g/);
    assert.match(onion, /Năng lượng 40 kcal/);
  });
});

describe('Trạng thái lỗi và đang tải', () => {
  const allKinds: NutritionErrorKind[] = [
    'api_unavailable',
    'not_found',
    'unauthorized',
    'forbidden',
    'rate_limited',
    'service_unavailable',
    'server_error',
    'timeout',
    'network',
    'invalid_input',
    'invalid_response',
    'unknown',
  ];

  it('mọi loại lỗi: có tiêu đề, giải thích, hướng dẫn; nút thử lại chỉ khi phù hợp', () => {
    for (const kind of allKinds) {
      const error = buildNutritionError(kind, 'dish');
      const markup = html(<NutritionErrorState error={error} onRetry={noop} onBack={noop} />);
      const shown = text(markup);
      assert.ok(shown.includes(error.title), kind);
      assert.ok(shown.includes(error.message), kind);
      assert.match(markup, /role="alert"/);
      assert.equal(/Thử lại/.test(shown), error.retryable, kind);
      assert.match(shown, /Về danh sách món/);
    }
  });

  it('câu chữ chính cho 404, 401/403, 429, 5xx, timeout, mạng, dữ liệu sai', () => {
    const shownFor = (kind: NutritionErrorKind, context: 'dish' | 'dish_list' = 'dish') =>
      text(html(<NutritionErrorState error={buildNutritionError(kind, context)} onRetry={noop} />));
    assert.match(shownFor('api_unavailable', 'dish_list'), /chưa khả dụng/);
    assert.match(shownFor('not_found'), /Không tìm thấy món ăn/);
    assert.match(shownFor('unauthorized'), /không yêu cầu đăng nhập/);
    assert.match(shownFor('forbidden'), /không có quyền/);
    assert.match(shownFor('service_unavailable'), /tạm thời không khả dụng/);
    assert.match(shownFor('server_error'), /Máy chủ gặp lỗi/);
    assert.match(shownFor('timeout'), /phản hồi quá lâu/);
    assert.match(shownFor('network'), /kiểm tra kết nối mạng/);
    assert.match(shownFor('invalid_response'), /không đúng định dạng/);
  });

  it('429: hiện thời gian chờ và khoá nút thử lại', () => {
    const error = buildNutritionError('rate_limited', 'dish_list', { retryAfterSeconds: 42 });
    const markup = html(<NutritionErrorState error={error} onRetry={noop} />);
    const shown = text(markup);
    assert.match(shown, /Bạn đang tra cứu quá nhanh/);
    assert.match(shown, /Vui lòng thử lại sau (42|41) giây\./);
    assert.match(shown, /Thử lại sau (42|41) giây/);
    assert.match(markup, /<button[^>]*disabled=""/);
  });

  it('đang tải lâu: gợi ý máy chủ đang khởi động', () => {
    assert.doesNotMatch(text(html(<NutritionLoadingState label="Đang tải..." />)), /khởi động/);
    assert.match(text(html(<NutritionLoadingState label="Đang tải..." slow />)), /khởi động lại/);
  });
});

describe('Chi tiết món (bố cục)', () => {
  it('thứ tự: tên → chính thức → lý do chặn → tham chiếu → khẩu phần → nguyên liệu', () => {
    const shown = text(
      html(
        <NutritionDishDetail
          dish={pho}
          summary={list.dishes[0]}
          onBack={noop}
          referenceSlot={<p>REFERENCE-SLOT</p>}
          portionSlot={<p>PORTION-SLOT</p>}
          ingredientsSlot={<p>INGREDIENTS-SLOT</p>}
        />,
      ),
    );
    const order = [
      'Phở bò',
      'Chưa có dữ liệu dinh dưỡng chính thức',
      'Lý do chưa có dữ liệu chính thức',
      'REFERENCE-SLOT',
      'PORTION-SLOT',
      'INGREDIENTS-SLOT',
    ].map((part) => shown.indexOf(part));
    assert.ok(
      order.every((index) => index >= 0),
      String(order),
    );
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      order,
    );
    assert.match(shown, /Công thức chưa được cân định lượng/);
  });

  it('món no_data không có tham chiếu vẫn nêu rõ lý do', () => {
    const shown = text(html(<NutritionDishDetail dish={botChien} onBack={noop} />));
    assert.match(shown, /bot_chien/);
    assert.match(shown, /Chưa có dữ liệu dinh dưỡng chính thức/);
    assert.match(shown, /Nguyên liệu "cooking_oil"/);
  });
});
