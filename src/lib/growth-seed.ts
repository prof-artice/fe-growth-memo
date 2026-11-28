/**
 * 成長Seed（FEFWRNGSolver v1.2.2 の GrowthRandom / GrowthRoll / RandomLevelUp を移植）。
 *
 * - Seed は 32bit 値で、表示・保存は16進8桁（大文字、ゼロ埋め）。
 * - 次の Seed は「初期化して1回だけ引いた値」で決まり、そのレベルで
 *   乱数を何回引いたかには依存しない。
 * - 能力の内部順は HP・力・魔力・技・速さ・幸運・守備・魔防・魅力。
 *   このアプリの表示順（STAT_LEAD 等）とは違うので、ここで変換する。
 * - 上限（キャップ）データはアプリに無いため、予測では上限なしとして扱う。
 * - 保証数 K は第3部より前の規則で固定する（原則2、保証なしユニットは0）。
 */
import type { Growth, StatId } from "./growth.ts";
import { CLASS_GROWTH, UNIT_GROWTH, type GrowthRates } from "./growth-rates.ts";

/** RNG の内部順（0:HP 1:力 2:魔力 3:技 4:速さ 5:幸運 6:守備 7:魔防 8:魅力）。 */
export const SEED_STAT_ORDER: StatId[] = [
  "hp",
  "str",
  "mag",
  "skl",
  "spd",
  "lck",
  "def",
  "res",
  "cha",
];

const HEX8 = /^[0-9A-Fa-f]{8}$/;

/** 16進8桁の文字列を Seed 値にする。不正なら null。 */
export function parseSeed(text: string | undefined | null): number | null {
  if (typeof text !== "string" || !HEX8.test(text.trim())) return null;
  return Number.parseInt(text.trim(), 16) >>> 0;
}

/** Seed 値を16進8桁（大文字・ゼロ埋め）にする。 */
export function formatSeed(seed: number): string {
  return (seed >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

/** 保存用に Seed 文字列を正規化する。不正なら undefined。 */
export function normalizeSeed(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  const seed = parseSeed(text);
  return seed === null ? undefined : formatSeed(seed);
}

function expand(value: number, index: number): number {
  return (Math.imul(1812433253, (value ^ (value >>> 30)) >>> 0) + index) >>> 0;
}

type RngState = [number, number, number, number];

function initRng(seed: number): RngState {
  const x = expand(seed >>> 0, 0);
  const y = expand(x, 1);
  const z = expand(y, 2);
  const w = expand(z, 3);
  return [x, y, z, w];
}

function next31(state: RngState): number {
  const [x, y, z, w] = state;
  const t = (x ^ ((x << 11) >>> 0)) >>> 0;
  const u = (w ^ (w >>> 19) ^ t ^ (t >>> 8)) >>> 0;
  state[0] = y;
  state[1] = z;
  state[2] = w;
  state[3] = u;
  return u & 0x7fffffff;
}

/** 1レベル進めた後の Seed。抽選回数に依存しない。 */
export function stepSeed(seed: number): number {
  return next31(initRng(seed));
}

/** steps 回進めた Seed。 */
export function advanceSeed(seed: number, steps: number): number {
  let current = seed >>> 0;
  for (let i = 0; i < steps; i++) current = stepSeed(current);
  return current;
}

function popcount(value: number): number {
  let v = value >>> 0;
  let count = 0;
  while (v) {
    count += v & 1;
    v >>>= 1;
  }
  return count;
}

/**
 * 内部順の実効成長率9個から、1レベル分の上昇量（内部順）と次の Seed を返す。
 * 元実装のキャップ判定は、呼び出し側で上限なし（全能力が対象）として渡す。
 */
export function rollLevelUp(
  seed: number,
  ratesInOrder: number[],
  targetStatCount: number,
): { gains: number[]; nextSeed: number } {
  const nextSeed = stepSeed(seed);
  const eligible = ratesInOrder.map((rate) => Math.max(0, rate));
  const guaranteedMask = eligible.reduce(
    (mask, rate, i) => (rate >= 100 ? mask | (1 << i) : mask),
    0,
  );
  const draws = eligible
    .map((rate, i) => ({ bit: 1 << i, remainder: rate % 100, weight: rate * 100 }))
    .filter((draw) => draw.remainder > 0);
  const eligibleCount = eligible.filter((rate) => rate > 0).length;
  const target = Math.min(targetStatCount, eligibleCount);

  const rng = initRng(seed);
  let bonusMask = 0;
  let grown = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    bonusMask = 0;
    for (const draw of draws) {
      if (next31(rng) % 1_000_000 < draw.remainder * 10_000) bonusMask |= draw.bit;
    }
    grown = popcount(guaranteedMask | bonusMask);
    if (grown >= Math.max(1, target)) break;
  }
  while (grown < target) {
    const candidates = draws.filter((draw) => !((guaranteedMask | bonusMask) & draw.bit));
    const totalWeight = candidates.reduce((sum, draw) => sum + draw.weight, 0);
    if (totalWeight <= 0) break;
    let ticket = next31(rng) % totalWeight;
    for (const draw of candidates) {
      if (ticket < draw.weight) {
        bonusMask |= draw.bit;
        grown += 1;
        break;
      }
      ticket -= draw.weight;
    }
  }
  const gains = eligible.map((rate, i) => Math.floor(rate / 100) + ((bonusMask >> i) & 1 ? 1 : 0));
  return { gains, nextSeed };
}

/** 実効成長率（個人＋兵種、下限0）。個人データが無いユニットは null。 */
export function effectiveGrowthRates(unitName: string, className: string): GrowthRates | null {
  const unit = UNIT_GROWTH[unitName];
  if (!unit) return null;
  const classRates = CLASS_GROWTH[className] ?? CLASS_GROWTH["平民"];
  const result = {} as GrowthRates;
  for (const id of SEED_STAT_ORDER) {
    result[id] = Math.max(0, unit.rates[id] + (classRates?.[id] ?? 0));
  }
  return result;
}

/** 第3部より前の保証数。個人データが無いユニットは null。 */
export function guaranteedStatCount(unitName: string): number | null {
  const unit = UNIT_GROWTH[unitName];
  if (!unit) return null;
  return unit.guarantee ? 2 : 0;
}

/**
 * その記録の開始 Seed から、上がる能力を予測する。
 * Seed が無い・個人データが無い場合は null（予測不可）。
 */
export function predictGrowth(
  seedText: string | undefined,
  unitName: string,
  className: string,
): Record<StatId, boolean> | null {
  const seed = parseSeed(seedText);
  if (seed === null) return null;
  const rates = effectiveGrowthRates(unitName, className);
  const target = guaranteedStatCount(unitName);
  if (!rates || target === null) return null;
  const ratesInOrder = SEED_STAT_ORDER.map((id) => rates[id]);
  const { gains } = rollLevelUp(seed, ratesInOrder, target);
  const result = {} as Record<StatId, boolean>;
  SEED_STAT_ORDER.forEach((id, i) => {
    result[id] = (gains[i] ?? 0) > 0;
  });
  return result;
}

/**
 * index の記録に Seed を設定し、それ以降の記録の Seed を連鎖で再計算する。
 * index より前の記録は変更しない。
 */
export function applySeedAt(rows: Growth[], index: number, seedText: string): Growth[] {
  const seed = parseSeed(seedText);
  if (seed === null || index < 0 || index >= rows.length) return rows;
  const next = rows.map((row) => ({ ...row }));
  let current = seed;
  for (let i = index; i < next.length; i++) {
    const row = next[i];
    if (!row) break;
    row.seed = formatSeed(current);
    current = stepSeed(current);
  }
  return next;
}

/**
 * 新規記録の開始 Seed（直前の記録の Seed を1つ進めたもの）。
 * 直前に Seed が無ければ null。
 */
export function nextRecordSeed(rows: Growth[]): string | null {
  const last = rows[rows.length - 1];
  const seed = parseSeed(last?.seed);
  if (seed === null) return null;
  return formatSeed(stepSeed(seed));
}

/**
 * スキップ（index の記録を削除）した後の並びに合わせ、Seed を1つ前倒しする。
 * 削除位置より後ろの Seed は、削除した回の分だけ前にずらして再計算する。
 * 削除した回・その前の回どちらにも Seed が無い場合は何もしない。
 */
export function rechainedAfterSkip(
  rowsAfterSkip: Growth[],
  removed: Growth | undefined,
  index: number,
): Growth[] {
  if (index < 0 || index >= rowsAfterSkip.length) return rowsAfterSkip;
  const before = rowsAfterSkip[index - 1];
  const beforeSeed = parseSeed(before?.seed);
  if (beforeSeed !== null)
    return applySeedAt(rowsAfterSkip, index, formatSeed(stepSeed(beforeSeed)));
  const removedSeed = removed?.seed;
  if (removedSeed) return applySeedAt(rowsAfterSkip, index, removedSeed);
  return rowsAfterSkip;
}
