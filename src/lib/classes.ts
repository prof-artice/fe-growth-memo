import type { Growth, StatId, StatValues } from "@/lib/growth";
import { statBefore } from "@/lib/growth";

export const CLASS_RANKS = ["初級", "中級", "上級", "最上級", "神将"] as const;
export type ClassRank = (typeof CLASS_RANKS)[number];
export const DEFAULT_CLASS = "平民";

export type ClassInfo = {
  name: string;
  rank: ClassRank;
  bonus: Record<StatId, number>;
  floor: Record<StatId, number>;
};

const STATS: StatId[] = ["hp", "str", "mag", "spd", "skl", "def", "res", "lck", "cha"];

function sheet(values: number[]): Record<StatId, number> {
  return Object.fromEntries(STATS.map((id, index) => [id, values[index] ?? 0])) as Record<StatId, number>;
}

export const CLASSES: ClassInfo[] = [
  { name: "平民", rank: "初級", bonus: sheet([0, 0, 0, 0, 0, 0, 0, 0, 0]), floor: sheet([20, 0, 0, 0, 0, 0, 0, 0, 0]) },
  { name: "闘士", rank: "初級", bonus: sheet([1, 1, 0, 0, 0, 0, 0, 0, 0]), floor: sheet([20, 8, 0, 3, 3, 3, 0, 3, 0]) },
  { name: "猟兵", rank: "初級", bonus: sheet([0, 0, 0, 1, 1, 0, 0, 0, 0]), floor: sheet([20, 3, 0, 8, 5, 3, 3, 3, 0]) },
  { name: "兵士", rank: "初級", bonus: sheet([0, 1, 0, 0, 0, 1, 0, 0, 0]), floor: sheet([20, 5, 0, 3, 5, 5, 0, 3, 0]) },
  { name: "飛駝兵", rank: "初級", bonus: sheet([0, 0, 0, 3, 1, 0, 0, 1, 0]), floor: sheet([20, 5, 0, 8, 5, 3, 3, 5, 0]) },
  { name: "呪い師", rank: "初級", bonus: sheet([0, 0, 1, 0, 0, 0, 1, 0, 0]), floor: sheet([20, 0, 8, 5, 5, 0, 5, 5, 0]) },
  { name: "剣士", rank: "中級", bonus: sheet([1, 0, 0, 2, 0, 0, -1, 0, 0]), floor: sheet([25, 10, 2, 10, 10, 3, 0, 3, 0]) },
  { name: "ブリガンド", rank: "中級", bonus: sheet([3, 2, 0, 0, 0, 1, -1, 0, 0]), floor: sheet([30, 10, 0, 5, 3, 3, 0, 0, 0]) },
  { name: "セスタス", rank: "中級", bonus: sheet([2, 1, 0, 1, 0, 2, -1, 0, 0]), floor: sheet([28, 10, 0, 10, 5, 5, 0, 3, 0]) },
  { name: "アーチャー", rank: "中級", bonus: sheet([0, 0, 0, 2, 2, 1, 0, 0, 0]), floor: sheet([23, 5, 2, 8, 10, 5, 3, 5, 0]) },
  { name: "ローグ", rank: "中級", bonus: sheet([0, 0, 0, 3, 1, 0, 1, 1, -1]), floor: sheet([23, 5, 2, 10, 10, 3, 3, 5, 0]) },
  { name: "重装歩兵", rank: "中級", bonus: sheet([2, 1, 0, -2, 0, 4, 0, 0, 0]), floor: sheet([25, 10, 0, 0, 5, 10, 0, 0, 0]) },
  { name: "軽騎兵", rank: "中級", bonus: sheet([1, 1, 0, 1, 0, 2, 0, 0, 1]), floor: sheet([28, 10, 0, 10, 10, 10, 3, 8, 0]) },
  { name: "戦車兵", rank: "中級", bonus: sheet([3, 1, 0, -2, 3, 3, 0, 0, 1]), floor: sheet([25, 10, 0, 0, 10, 8, 0, 3, 0]) },
  { name: "騎甲駝兵", rank: "中級", bonus: sheet([1, 0, 0, 2, 0, 2, 0, 0, 0]), floor: sheet([28, 8, 0, 10, 10, 8, 3, 5, 0]) },
  { name: "天翼兵", rank: "中級", bonus: sheet([0, 0, 0, 4, 1, 1, 2, 0, 1]), floor: sheet([25, 8, 5, 10, 10, 5, 10, 10, 0]) },
  { name: "シャーマン", rank: "中級", bonus: sheet([0, 0, 2, 1, 1, 0, 2, 0, -1]), floor: sheet([20, 2, 10, 10, 10, 0, 8, 8, 0]) },
  { name: "プリースト", rank: "中級", bonus: sheet([0, 0, 1, 0, 0, 0, 3, 2, 1]), floor: sheet([20, 2, 10, 5, 5, 0, 10, 10, 0]) },
  { name: "シドー", rank: "上級", bonus: sheet([3, 0, 0, 7, 3, 0, 0, 0, 0]), floor: sheet([27, 11, 3, 13, 12, 4, 0, 4, 0]) },
  { name: "踊り子", rank: "上級", bonus: sheet([4, 0, 0, 9, 5, 0, 0, 0, 5]), floor: sheet([29, 13, 4, 16, 15, 5, 1, 6, 0]) },
  { name: "ウォーリアー", rank: "上級", bonus: sheet([4, 4, 0, 1, 0, 0, 0, 0, 0]), floor: sheet([33, 13, 0, 7, 4, 4, 0, 1, 0]) },
  { name: "鍛冶師", rank: "上級", bonus: sheet([5, 1, 1, 1, 0, 3, 1, 0, 0]), floor: sheet([33, 13, 8, 7, 4, 4, 0, 1, 0]) },
  { name: "スナイパー", rank: "上級", bonus: sheet([1, 0, 0, 5, 5, 0, 0, 0, 0]), floor: sheet([24, 6, 3, 10, 13, 6, 4, 6, 0]) },
  { name: "フォレストナイト", rank: "上級", bonus: sheet([1, 0, 0, 5, 2, 1, 0, 0, 0]), floor: sheet([24, 6, 3, 10, 13, 6, 4, 6, 0]) },
  { name: "レンジャー", rank: "上級", bonus: sheet([1, 0, 0, 7, 4, 0, 1, 1, -1]), floor: sheet([24, 6, 3, 13, 12, 4, 4, 7, 0]) },
  { name: "ガーディアン", rank: "上級", bonus: sheet([3, 1, 0, 1, 0, 3, 4, 0, 0]), floor: sheet([27, 12, 8, 0, 7, 13, 8, 1, 0]) },
  { name: "ヘヴィアーマー", rank: "上級", bonus: sheet([5, 3, 0, -5, 0, 9, -1, 0, 0]), floor: sheet([27, 12, 0, 0, 7, 13, 0, 1, 0]) },
  { name: "バーディンガー", rank: "上級", bonus: sheet([3, 0, 0, 1, 0, 1, 0, 0, 3]), floor: sheet([30, 12, 0, 12, 12, 12, 4, 9, 0]) },
  { name: "カタフラクト", rank: "上級", bonus: sheet([5, 2, 0, -1, 0, 5, 0, 0, 0]), floor: sheet([30, 12, 0, 12, 12, 12, 4, 9, 0]) },
  { name: "カラドリオス", rank: "上級", bonus: sheet([2, 0, 1, 3, 0, 1, 2, 0, 0]), floor: sheet([30, 9, 8, 12, 12, 10, 8, 6, 0]) },
  { name: "ドラグーン", rank: "上級", bonus: sheet([2, 1, 0, 3, 1, 1, 0, 0, 0]), floor: sheet([27, 9, 6, 13, 12, 6, 12, 12, 0]) },
  { name: "ウァテス", rank: "上級", bonus: sheet([1, 0, 4, 3, 4, 0, 4, 0, -1]), floor: sheet([21, 2, 13, 12, 12, 0, 10, 10, 0]) },
  { name: "ビショップ", rank: "上級", bonus: sheet([1, 0, 3, 1, 0, 0, 5, 3, 3]), floor: sheet([21, 2, 12, 7, 7, 0, 12, 13, 0]) },
  { name: "トルバドール", rank: "上級", bonus: sheet([0, 0, 1, 1, 1, 1, 2, 0, 3]), floor: sheet([21, 2, 12, 7, 7, 0, 12, 13, 0]) },
  { name: "戦象兵", rank: "上級", bonus: sheet([10, 2, 0, -5, 3, 7, 0, 0, 3]), floor: sheet([26, 12, 0, 0, 13, 10, 0, 4, 0]) },
  { name: "バトルマスター", rank: "最上級", bonus: sheet([13, 6, 0, 2, 0, 4, 0, 0, 0]), floor: sheet([36, 16, 1, 8, 5, 6, 1, 2, 0]) },
  { name: "ソードマスター", rank: "最上級", bonus: sheet([5, 2, 0, 7, 7, 0, 0, 0, 0]), floor: sheet([29, 13, 4, 16, 15, 5, 1, 6, 0]) },
  { name: "ハイエピタフ", rank: "最上級", bonus: sheet([5, 2, 2, 3, 3, 2, 0, 0, 0]), floor: sheet([29, 13, 10, 16, 15, 10, 1, 6, 0]) },
  { name: "バトルモンク", rank: "最上級", bonus: sheet([5, 2, 0, 5, 2, 2, 4, 0, 0]), floor: sheet([36, 16, 1, 8, 5, 6, 1, 2, 0]) },
  { name: "マスターアーチ", rank: "最上級", bonus: sheet([4, 2, 0, 5, 9, 0, 0, 0, 0]), floor: sheet([26, 8, 4, 13, 16, 8, 5, 8, 0]) },
  { name: "ボウナイト", rank: "最上級", bonus: sheet([3, 2, 0, 7, 5, 2, 0, 0, 0]), floor: sheet([26, 8, 4, 13, 16, 8, 5, 8, 0]) },
  { name: "シャドーシーカー", rank: "最上級", bonus: sheet([4, 0, 0, 9, 7, 0, 0, 2, -2]), floor: sheet([26, 8, 4, 16, 15, 5, 6, 9, 0]) },
  { name: "ホーリーランサー", rank: "最上級", bonus: sheet([5, 4, 0, 2, 4, 4, 5, 0, 0]), floor: sheet([29, 15, 10, 2, 9, 15, 10, 2, 0]) },
  { name: "フォートレス", rank: "最上級", bonus: sheet([9, 6, 0, -6, 4, 13, -2, 0, 0]), floor: sheet([30, 15, 1, 0, 9, 17, 0, 2, 0]) },
  { name: "オリハルディア", rank: "最上級", bonus: sheet([7, 3, 0, 2, 3, 2, 0, 0, 2]), floor: sheet([33, 14, 1, 14, 14, 14, 6, 11, 0]) },
  { name: "グレートナイト", rank: "最上級", bonus: sheet([12, 5, 0, -4, 2, 5, 0, 0, 0]), floor: sheet([34, 15, 1, 13, 14, 14, 4, 10, 0]) },
  { name: "聖天翼兵", rank: "最上級", bonus: sheet([3, 0, 0, 5, 3, 0, 5, 0, 2]), floor: sheet([29, 12, 8, 15, 14, 8, 14, 14, 0]) },
  { name: "ドラゴンマスター", rank: "最上級", bonus: sheet([5, 2, 0, 3, 3, 3, 0, 0, 0]), floor: sheet([29, 12, 8, 15, 14, 8, 14, 14, 0]) },
  { name: "ドルイド", rank: "最上級", bonus: sheet([4, 0, 7, 4, 7, 0, 5, 0, -2]), floor: sheet([22, 3, 16, 14, 15, 0, 12, 12, 0]) },
  { name: "ワイズマン", rank: "最上級", bonus: sheet([4, 0, 5, 2, 2, 0, 9, 4, 2]), floor: sheet([22, 3, 15, 8, 9, 0, 15, 16, 0]) },
  { name: "ヴァルキュリウム", rank: "最上級", bonus: sheet([2, 0, 2, 2, 3, 2, 3, 0, 2]), floor: sheet([22, 3, 15, 9, 9, 2, 15, 15, 0]) },
  { name: "ザ・ブレイド", rank: "神将", bonus: sheet([7, 4, 4, 7, 7, 0, 0, 0, 2]), floor: sheet([31, 15, 5, 19, 18, 6, 5, 8, 0]) },
  { name: "ジ・アプサラス", rank: "神将", bonus: sheet([5, 2, 4, 7, 5, 0, 0, 0, 9]), floor: sheet([30, 15, 5, 20, 17, 6, 5, 8, 0]) },
  { name: "ジ・エターナル", rank: "神将", bonus: sheet([12, 6, 0, 2, 1, 5, 0, 0, 2]), floor: sheet([40, 20, 5, 10, 6, 8, 5, 5, 0]) },
  { name: "ザ・ゴッドハンド", rank: "神将", bonus: sheet([7, 4, 4, 5, 2, 4, 5, 0, 2]), floor: sheet([38, 18, 5, 11, 6, 8, 5, 5, 0]) },
  { name: "ザ・カラミティ", rank: "神将", bonus: sheet([5, 2, 4, 7, 5, 0, 4, 4, 0]), floor: sheet([28, 9, 5, 20, 18, 6, 8, 12, 0]) },
  { name: "ザ・トライデント", rank: "神将", bonus: sheet([7, 4, 4, 2, 4, 5, 5, 0, 2]), floor: sheet([32, 17, 11, 5, 11, 18, 13, 4, 0]) },
  { name: "ザ・キャバリアー", rank: "神将", bonus: sheet([11, 3, 0, 4, 5, 5, 1, 0, 2]), floor: sheet([36, 17, 5, 17, 16, 16, 8, 13, 0]) },
  { name: "ジ・アヴァタール", rank: "神将", bonus: sheet([5, 0, 9, 2, 2, 0, 9, 5, 2]), floor: sheet([23, 5, 18, 10, 10, 5, 19, 19, 0]) },
];

const BY_NAME = new Map(CLASSES.map((item) => [item.name, item]));

export function classInfo(name: string | undefined): ClassInfo {
  return BY_NAME.get(name ?? "") ?? BY_NAME.get(DEFAULT_CLASS)!;
}

export function classesInRank(rank: ClassRank): ClassInfo[] {
  return CLASSES.filter((item) => item.rank === rank);
}

/**
 * At `throughIndex` (the level-up being viewed; -1 if there is no record yet),
 * raise starting stats so initial + growths up to that level meet the class floor.
 * Later class changes never lower these values. Class bonuses are not stored.
 */
export function raiseInitialsForClass(
  sheetValues: StatValues | undefined,
  rows: Growth[],
  info: ClassInfo,
  throughIndex: number,
): StatValues {
  const next: StatValues = { ...(sheetValues ?? {}) };
  for (const id of STATS) {
    const floor = info.floor[id];
    const start = next[id];
    if (floor <= 0 || start === undefined) continue;
    const personal = statBefore(start, rows, throughIndex + 1, id) ?? start;
    if (personal < floor) next[id] = start + (floor - personal);
  }
  return next;
}
