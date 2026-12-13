import { NUTRITION_CONFIG } from '@/lib/constants/nutrition';
import type {
  NutrientValues,
  NutritionDataQuality,
  NutritionDishNutrition,
  NutritionIngredientContribution,
  NutritionMatchQuality,
  NutritionPortionResult,
} from '@/lib/validation/schemas/nutrition.schema';

/**
 * Hàm hiển thị cho Tra cứu dinh dưỡng. Chỉ định dạng và dịch nhãn, KHÔNG tính toán:
 * không cộng/nhân/chia số liệu, không đổi `null` thành 0 (Q164).
 */

/** Hiển thị thay cho giá trị `null` (chưa biết). */
export const NOT_AVAILABLE_TEXT = 'Chưa có';

export type NutrientKey = keyof NutrientValues;

export const NUTRIENT_ROWS: ReadonlyArray<{ key: NutrientKey; label: string; unit: string }> = [
  { key: 'energy_kcal', label: 'Năng lượng', unit: 'kcal' },
  { key: 'protein_g', label: 'Chất đạm (protein)', unit: 'g' },
  { key: 'carbs_g', label: 'Tinh bột (carbohydrate)', unit: 'g' },
  { key: 'fat_g', label: 'Chất béo', unit: 'g' },
];

const numberFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });

/** Định dạng số theo kiểu Việt Nam, giữ tối đa 3 chữ số thập phân như dữ liệu AI trả. */
export function formatNutritionNumber(value: number): string {
  return numberFormatter.format(value);
}

/** `null` → "Chưa có"; số (kể cả 0 thật) → "12,5 g". */
export function formatNutrientValue(value: number | null, unit: string): string {
  return value === null ? NOT_AVAILABLE_TEXT : `${formatNutritionNumber(value)} ${unit}`;
}

export function formatGrams(value: number | null): string {
  return formatNutrientValue(value, 'g');
}

export interface DataQualityDisplay {
  label: string;
  description: string;
  tone: 'official' | 'reference' | 'empty';
}

export const DATA_QUALITY_DISPLAY: Record<NutritionDataQuality, DataQualityDisplay> = {
  recipe_derived: {
    label: 'Dữ liệu chính thức',
    description: 'Tính từ công thức đã cân và nguồn dữ liệu đã được xác minh.',
    tone: 'official',
  },
  reference_proxy: {
    label: 'Chỉ có tham chiếu',
    description:
      'Chưa có dữ liệu chính thức. Chỉ có bản ghi tham chiếu FNDDS gần giống, không phải dinh dưỡng của món này.',
    tone: 'reference',
  },
  no_data: {
    label: 'Chưa có dữ liệu',
    description: 'Chưa có dữ liệu dinh dưỡng chính thức cho món này.',
    tone: 'empty',
  },
};

export const MATCH_QUALITY_LABELS: Record<NutritionMatchQuality, string> = {
  exact: 'Khớp chính xác',
  close: 'Khớp gần đúng',
  proxy: 'Thực phẩm khác dùng tạm (proxy)',
  unmapped: 'Chưa có bản ghi tương ứng',
};

export const FOOD_STATE_LABELS: Record<'raw' | 'cooked' | 'processed', string> = {
  raw: 'Sống',
  cooked: 'Đã nấu chín',
  processed: 'Đã chế biến',
};

export const PORTION_SOURCE_LABELS: Record<
  NonNullable<NutritionPortionResult['portion_source']>,
  string
> = {
  default_portion: 'Khẩu phần chuẩn đã cân',
  user_confirmed: 'Theo số gram bạn nhập',
  count_based: 'Theo số phần',
};

export const RECIPE_STATUS_LABELS: Record<'pending_weighing' | 'weighed', string> = {
  pending_weighing: 'Công thức chưa được cân định lượng',
  weighed: 'Công thức đã được cân định lượng',
};

export interface TranslatedText {
  /** Câu tiếng Việt để hiển thị (hoặc nguyên văn nếu chưa có bản dịch). */
  text: string;
  translated: boolean;
}

type Translator = (match: RegExpExecArray) => string;

/**
 * Mẫu blocker/reason/assumption của AI N1/N2a/N2b (tiếng Anh). Mẫu lạ giữ nguyên văn (Q174).
 */
const TRANSLATIONS: ReadonlyArray<[RegExp, Translator]> = [
  [/^team recipe not weighed$/, () => 'Công thức của nhóm chưa được cân định lượng.'],
  [
    /^ingredient ([a-z0-9_]+): proxy match \(a different food\), not eligible for recipe_derived$/,
    (m) =>
      `Nguyên liệu "${m[1]}": chỉ đối chiếu được với một thực phẩm khác (proxy), chưa đủ điều kiện để tính dữ liệu chính thức.`,
  ],
  [
    /^ingredient ([a-z0-9_]+): close match without match_note$/,
    (m) => `Nguyên liệu "${m[1]}": khớp gần đúng nhưng chưa có ghi chú đối chiếu.`,
  ],
  [
    /^ingredient ([a-z0-9_]+): unmapped \(no matching food record\)$/,
    (m) => `Nguyên liệu "${m[1]}": chưa có bản ghi thực phẩm tương ứng.`,
  ],
  [
    /^ingredient ([a-z0-9_]+): source ([A-Za-z0-9_.-]+) is not licensed for values$/,
    (m) => `Nguyên liệu "${m[1]}": nguồn dữ liệu "${m[2]}" chưa có giấy phép dùng số liệu.`,
  ],
  [
    /^ingredient ([a-z0-9_]+): not in dataset$/,
    (m) => `Nguyên liệu "${m[1]}": không có trong bộ dữ liệu.`,
  ],
  [/^dish ([a-z0-9_]+): not in dataset$/, (m) => `Món "${m[1]}": không có trong bộ dữ liệu.`],
  [
    /^recipe provenance: source [A-Za-z0-9_.-]+ is not in the dataset$/,
    () => 'Nguồn gốc định lượng công thức chưa có trong bộ dữ liệu.',
  ],
  [
    /^recipe provenance: source [A-Za-z0-9_.-]+ \(team recipe grams\) has no verified origin and license yet\b/,
    () => 'Định lượng công thức của nhóm chưa được xác minh nguồn gốc và giấy phép sử dụng.',
  ],
  [
    /^dish is (no_data|reference_proxy|recipe_derived): no official numbers$/,
    (m) =>
      `Món ăn chưa có dữ liệu chính thức (${DATA_QUALITY_DISPLAY[m[1] as NutritionDataQuality].label.toLowerCase()}) nên chưa có số cho khẩu phần.`,
  ],
  [/^no weighed weight for size ([SML])$/, (m) => `Chưa có khối lượng đã cân cho cỡ ${m[1]}.`],
  [
    /^no weighed unit weight for this dish$/,
    () => 'Chưa có khối lượng đã cân cho mỗi phần của món này.',
  ],
  [
    /^no cooking yield or retention factor applied\b/,
    () =>
      'Chưa áp dụng hệ số hao hụt khi nấu: khối lượng công thức là tổng số gram nguyên liệu đã cân, theo trạng thái ghi trong dữ liệu.',
  ],
];

export function translateNutritionText(text: string): TranslatedText {
  const trimmed = text.trim();
  for (const [pattern, translate] of TRANSLATIONS) {
    const match = pattern.exec(trimmed);
    if (match) return { text: translate(match), translated: true };
  }
  return { text: trimmed, translated: false };
}

const BLOCKER_INGREDIENT_PATTERN = /^ingredient ([a-z0-9_]{1,64}):/;

export interface MentionedIngredients {
  ids: string[];
  /** `true` chỉ khi danh sách lấy từ `contributions` của món chính thức (đủ mọi dòng công thức). */
  complete: boolean;
}

/**
 * Nguyên liệu hiển thị cho một món (Q170).
 * - Món chính thức: mỗi dòng công thức có một `contribution` → danh sách đầy đủ.
 * - Món bị chặn: API không trả danh sách công thức; chỉ lấy id có sẵn trong `match_notes` và
 *   trong blocker `ingredient <id>: ...`. Không suy diễn, không bổ sung nguyên liệu nào khác.
 */
export function getMentionedIngredients(
  nutrition: NutritionDishNutrition,
  official: boolean,
): MentionedIngredients {
  const ids: string[] = [];
  const add = (id: string) => {
    if (NUTRITION_CONFIG.KEY_PATTERN.test(id) && !ids.includes(id)) ids.push(id);
  };
  if (official && nutrition.contributions.length > 0) {
    // Một nguyên liệu có thể nằm ở nhiều dòng công thức (AI không cấm): danh sách nguyên liệu
    // chỉ liệt kê mỗi nguyên liệu một lần, theo thứ tự xuất hiện đầu tiên.
    nutrition.contributions.forEach((line) => add(line.ingredient_id));
    return { ids, complete: true };
  }
  Object.keys(nutrition.match_notes).forEach(add);
  nutrition.blockers.forEach((blocker) => {
    const match = BLOCKER_INGREDIENT_PATTERN.exec(blocker);
    if (match) add(match[1]);
  });
  return { ids, complete: false };
}

export interface ContributionRow {
  /** Khoá React duy nhất và ổn định: id nguyên liệu + thứ tự dòng của id đó. */
  key: string;
  /** Dòng công thức đúng như AI trả, không sửa số. */
  line: NutritionIngredientContribution;
  /** Thứ tự (từ 1) của dòng này trong các dòng cùng nguyên liệu. */
  occurrence: number;
  /** Số dòng công thức dùng nguyên liệu này (1 = không lặp). */
  occurrences: number;
}

/**
 * Bảng đóng góp của món chính thức: mỗi dòng công thức là một hàng.
 * Nguyên liệu lặp ở nhiều dòng (ví dụ nước mắm trong nước dùng và nước chấm) giữ nguyên từng
 * dòng với số AI tính cho dòng đó: KHÔNG cộng gộp (Q164), tổng của món vẫn là `per_100g` /
 * `per_serving` do AI trả. Hàng lặp được đánh số để phân biệt.
 */
export function toContributionRows(
  contributions: readonly NutritionIngredientContribution[],
): ContributionRow[] {
  const totals = new Map<string, number>();
  contributions.forEach((line) => {
    totals.set(line.ingredient_id, (totals.get(line.ingredient_id) ?? 0) + 1);
  });
  const seen = new Map<string, number>();
  return contributions.map((line) => {
    const occurrence = (seen.get(line.ingredient_id) ?? 0) + 1;
    seen.set(line.ingredient_id, occurrence);
    return {
      key: `${line.ingredient_id}#${occurrence}`,
      line,
      occurrence,
      occurrences: totals.get(line.ingredient_id) ?? 1,
    };
  });
}

/** Chỉ hiển thị link nguồn dạng https (tránh `javascript:` hoặc link nội bộ). */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}
