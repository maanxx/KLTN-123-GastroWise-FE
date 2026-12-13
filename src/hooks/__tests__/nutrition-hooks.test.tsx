import type { ReactElement } from 'react';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  DISH_LIST,
  DISH_PHO_BO_WITH_REFERENCE,
} from '../../lib/api/__tests__/fixtures/nutritionPayloads';
import { nutritionQueryKeys } from '../../lib/api/nutritionQueries';
import {
  dishListResponseSchema,
  dishResponseSchema,
} from '../../lib/validation/schemas/nutrition.schema';
import {
  useNutritionDish,
  useNutritionDishes,
  useNutritionIngredient,
} from '../queries/useNutrition';
import { useDelayedFlag } from '../useDelayedFlag';
import { secondsUntil, useSecondsUntil } from '../useSecondsUntil';

/**
 * Hook render bằng React thật (SSR, không cần DOM). Render phía server không gửi request,
 * nên test này kiểm cách hook nối với cache (đúng query key) và trạng thái tắt/bật.
 */

function renderWithClient(client: QueryClient, element: ReactElement): string {
  return renderToStaticMarkup(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}

function DishListProbe() {
  const query = useNutritionDishes();
  return <p>{`${query.status}|${query.data?.dishes.length ?? 'none'}`}</p>;
}

function DishProbe({ dishKey, withReference }: { dishKey: string | null; withReference: boolean }) {
  const query = useNutritionDish(dishKey, withReference);
  return (
    <p>{`${query.status}|${query.fetchStatus}|${query.data?.reference_values_included ?? 'none'}`}</p>
  );
}

function IngredientProbe({ ingredientId }: { ingredientId: string | null }) {
  const query = useNutritionIngredient(ingredientId);
  return <p>{`${query.status}|${query.fetchStatus}`}</p>;
}

function TimerProbe({ deadline, active }: { deadline: number | null; active: boolean }) {
  const seconds = useSecondsUntil(deadline);
  const slow = useDelayedFlag(active, 8_000);
  return <p>{`${seconds}|${String(slow)}`}</p>;
}

describe('useNutritionDishes / useNutritionDish / useNutritionIngredient', () => {
  it('đọc danh sách món từ cache theo đúng key', () => {
    const client = new QueryClient();
    client.setQueryData(nutritionQueryKeys.dishList(), dishListResponseSchema.parse(DISH_LIST));
    assert.equal(renderWithClient(client, <DishListProbe />), '<p>success|5</p>');
  });

  it('chưa có dữ liệu: đang chờ, không có số liệu', () => {
    assert.equal(renderWithClient(new QueryClient(), <DishListProbe />), '<p>pending|none</p>');
  });

  it('chi tiết món có tham chiếu dùng key riêng', () => {
    const client = new QueryClient();
    client.setQueryData(
      nutritionQueryKeys.dish('pho_bo', true),
      dishResponseSchema.parse(DISH_PHO_BO_WITH_REFERENCE),
    );
    assert.equal(
      renderWithClient(client, <DishProbe dishKey="pho_bo" withReference />),
      '<p>success|idle|true</p>',
    );
    // Key "không kèm tham chiếu" chưa có dữ liệu: không dùng nhầm dữ liệu tham chiếu.
    assert.match(
      renderWithClient(client, <DishProbe dishKey="pho_bo" withReference={false} />),
      /^<p>pending\|/,
    );
  });

  it('chưa chọn món / nguyên liệu: query tắt (không tải)', () => {
    const client = new QueryClient();
    assert.equal(
      renderWithClient(client, <DishProbe dishKey={null} withReference={false} />),
      '<p>pending|idle|none</p>',
    );
    assert.equal(
      renderWithClient(client, <IngredientProbe ingredientId={null} />),
      '<p>pending|idle</p>',
    );
  });
});

describe('useSecondsUntil / useDelayedFlag', () => {
  it('secondsUntil làm tròn lên, không âm', () => {
    assert.equal(secondsUntil(null, 1_000), 0);
    assert.equal(secondsUntil(43_000, 1_000), 42);
    assert.equal(secondsUntil(1_500, 1_000), 1);
    assert.equal(secondsUntil(500, 1_000), 0);
  });

  it('render đầu: đếm ngược từ mốc, cờ tải chậm chưa bật', () => {
    const html = renderToStaticMarkup(<TimerProbe deadline={Date.now() + 30_000} active />);
    assert.match(html, /^<p>(30|29)\|false<\/p>$/);
    assert.equal(
      renderToStaticMarkup(<TimerProbe deadline={null} active={false} />),
      '<p>0|false</p>',
    );
  });
});
