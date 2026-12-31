export function rollLevelUp(
  seed: number,
  ratesInOrder: number[],
  targetStatCount: number,
): { gains: number[]; nextSeed: number } {
  const { gains, nextSeed } = rollLevelUpDetailed(seed, ratesInOrder, targetStatCount);
  return { gains, nextSeed };
}

/**
 * rollLevelUp に加えて、各能力の抽選値（0〜99、その Seed で引いた百分率）も返す。
 * 抽選しなかった能力（端数なし・補完で上がった能力）は null。
 */
export function rollLevelUpDetailed(
  seed: number,
  ratesInOrder: number[],
  targetStatCount: number,
): { gains: number[]; nextSeed: number; rolls: (number | null)[] } {
  const nextSeed = stepSeed(seed);
  const eligible = ratesInOrder.map((rate) => Math.max(0, rate));
  const guaranteedMask = eligible.reduce(
    (mask, rate, i) => (rate >= 100 ? mask | (1 << i) : mask),
    0,
  );
  const draws = eligible
    .map((rate, i) => ({ index: i, bit: 1 << i, remainder: rate % 100, weight: rate * 100 }))
    .filter((draw) => draw.remainder > 0);
  const eligibleCount = eligible.filter((rate) => rate > 0).length;
  const target = Math.min(targetStatCount, eligibleCount);

  const rng = initRng(seed);
  let bonusMask = 0;
  let grown = 0;
  let rolls: (number | null)[] = eligible.map(() => null);
  for (let attempt = 0; attempt < 4; attempt++) {
    bonusMask = 0;
    const attemptRolls: (number | null)[] = eligible.map(() => null);
    for (const draw of draws) {
      const value = next31(rng) % 1_000_000;
      attemptRolls[draw.index] = Math.floor(value / 10_000);
      if (value < draw.remainder * 10_000) bonusMask |= draw.bit;
    }
    rolls = attemptRolls;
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
  return { gains, nextSeed, rolls };
}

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
import { CLASS_GROWTH, CLASS_TIER, UNIT_GROWTH, type GrowthRates } from "./growth-rates.ts";
import {
  CLASS_ANIMAL,
  animalByName,
  animalsOfType,
  availableAnimalsOfType,
  type AnimalType,
} from "./growth-animals.ts";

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
/** 騎乗動物の選択（動物名と親密度0～5）。 */
export type MountSelection = { animal: string; affection: number };

/** 予測の追加条件。level はその記録の到達レベル（スキル補正の判定に使う）。part3 は第三部（最低保証なし）。 */
export type PredictOptions = { mount?: MountSelection | null; level?: number; part3?: boolean };

const ZERO_RATES: GrowthRates = {
  hp: 0,
  str: 0,
  mag: 0,
  spd: 0,
  skl: 0,
  def: 0,
  res: 0,
  lck: 0,
  cha: 0,
};

/**
 * 兵種スキルの成長率補正（EffectiveGrowthRates.cs の GrowthSkillBonus）。
 * 戦車兵の道はレベル35/45、戦象兵の道はレベル45で段階が上がる。
 * 段階は「レベルアップ前のレベル」が基準で、35→36のレベルアップから効く
 * （実挙動で確認済み）。level には到達レベルが渡るため、36/46以上で適用する。
 */
export function skillBonusRates(className: string, level: number | undefined): GrowthRates {
  if (level === undefined) return ZERO_RATES;
  if (className === "戦車兵") {
    if (level >= 46)
      return { hp: 10, str: 15, mag: 5, spd: 5, skl: 10, def: 20, res: 5, lck: 5, cha: 10 };
    if (level >= 36) return { hp: 10, str: 5, mag: 5, spd: 5, skl: 5, def: 10, res: 0, lck: 0, cha: 5 };
    return ZERO_RATES;
  }
  if (className === "戦象兵" && level >= 46)
    return { hp: 10, str: 10, mag: 0, spd: 0, skl: 10, def: 10, res: 10, lck: 0, cha: 0 };
  return ZERO_RATES;
}

/** その兵種・レベル・動物選択での動物補正（種類が合わない場合はゼロ）。 */
export function animalBonusRates(className: string, mount: MountSelection | null | undefined): GrowthRates {
  const classAnimal = CLASS_ANIMAL[className];
  if (!classAnimal || !mount) return ZERO_RATES;
  const animal = animalByName(mount.animal);
  if (!animal || animal.type !== classAnimal.type) return ZERO_RATES;
  const affection = Math.min(5, Math.max(0, Math.floor(mount.affection)));
  const bond = animal.bonds[affection] ?? ZERO_RATES;
  const result = {} as GrowthRates;
  for (const id of SEED_STAT_ORDER) result[id] = (bond[id] ?? 0) * classAnimal.multiplier;
  return result;
}

/**
 * 実効成長率（個人＋兵種＋動物×係数＋スキル補正、下限0）。
 * 個人データが無いユニットは null。
 */
export function effectiveGrowthRates(
  unitName: string,
  className: string,
  options?: PredictOptions,
): GrowthRates | null {
  const unit = UNIT_GROWTH[unitName];
  if (!unit) return null;
  const classRates = CLASS_GROWTH[className] ?? CLASS_GROWTH["平民"];
  const animal = animalBonusRates(className, options?.mount);
  const skill = skillBonusRates(className, options?.level);
  const result = {} as GrowthRates;
  for (const id of SEED_STAT_ORDER) {
    result[id] = Math.max(0, unit.rates[id] + (classRates?.[id] ?? 0) + animal[id] + skill[id]);
  }
  return result;
}

/** 最低保証数。第3部では全員0、第3部より前は原則2（一部ユニットは常時0）。個人データが無いユニットは null。 */
export function guaranteedStatCount(unitName: string, part3 = false): number | null {
  const unit = UNIT_GROWTH[unitName];
  if (!unit) return null;
  if (part3) return 0;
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
  options?: PredictOptions,
): Record<StatId, boolean> | null {
  const detailed = predictGrowthDetailed(seedText, unitName, className, options);
  return detailed ? detailed.grown : null;
}

/** predictGrowth に加えて、各能力の抽選値（0〜99、抽選なしは null）も返す。 */
export function predictGrowthDetailed(
  seedText: string | undefined,
  unitName: string,
  className: string,
  options?: PredictOptions,
): { grown: Record<StatId, boolean>; rolls: Record<StatId, number | null> } | null {
  const seed = parseSeed(seedText);
  if (seed === null) return null;
  const rates = effectiveGrowthRates(unitName, className, options);
  const target = guaranteedStatCount(unitName, options?.part3 === true);
  if (!rates || target === null) return null;
  const ratesInOrder = SEED_STAT_ORDER.map((id) => rates[id]);
  const { gains, rolls } = rollLevelUpDetailed(seed, ratesInOrder, target);
  const grown = {} as Record<StatId, boolean>;
  const rollMap = {} as Record<StatId, number | null>;
  SEED_STAT_ORDER.forEach((id, i) => {
    grown[id] = (gains[i] ?? 0) > 0;
    rollMap[id] = rolls[i] ?? null;
  });
  return { grown, rolls: rollMap };
}

/** 予測で上がる能力の数。 */
export function grownStatCount(predicted: Record<StatId, boolean> | null): number {
  if (!predicted) return 0;
  return SEED_STAT_ORDER.reduce((count, id) => count + (predicted[id] ? 1 : 0), 0);
}

/**
 * レベルに応じた転職候補の兵種名。
 * Lv1～5は平民のみ、Lv6～20は初級、Lv21～34は初級＋中級、
 * Lv35～45は初級＋中級＋上級、Lv46～は最上級まで。神将級は候補にしない。
 */
export function candidateClassNames(level: number, includeDivine = false): string[] {
  // 神将はレベル帯に関係なく、設定（チェック）だけで候補に入れる。
  const divine = includeDivine
    ? Object.keys(CLASS_GROWTH).filter((name) => (CLASS_TIER[name] ?? "") === "神将")
    : [];
  if (level <= 5) return ["平民", ...divine];
  const tiers =
    level <= 20
      ? ["初級"]
      : level <= 34
        ? ["初級", "中級"]
        : level <= 45
          ? ["初級", "中級", "上級"]
          : ["初級", "中級", "上級", "最上級"];
  return [...Object.keys(CLASS_GROWTH).filter((name) => tiers.includes(CLASS_TIER[name] ?? "")), ...divine];
}

export type RecommendationVariant = {
  /** null は騎乗動物無し。動物ありは親密度5固定で計算する。 */
  mount: MountSelection | null;
  grown: Record<StatId, boolean>;
  count: number;
  /** 上がった能力のうち、優先能力に指定されたものの数。 */
  priorityCount: number;
};

export type ClassRecommendation = {
  className: string;
  /** 騎乗動物無しの場合の結果（従来表示と互換）。 */
  grown: Record<StatId, boolean>;
  count: number;
  priorityCount: number;
  /** 無しの結果と差がある動物だけを含む、全バリアント（先頭は無し、動物は上がる数が多い順）。 */
  variants: RecommendationVariant[];
  /** 全バリアントの最大の上がる数。推奨の判定と並び順に使う。 */
  maxCount: number;
  /** 全バリアントの最大の優先能力の上がる数。 */
  maxPriorityCount: number;
  /** 今の兵種のまま騎乗動物を乗り換える候補（className は今の兵種と同名）。 */
  mountSwitch?: boolean;
};

/** 上がった能力のうち、優先能力に指定されたものの数。 */
export function priorityGrownCount(
  grown: Record<StatId, boolean> | null | undefined,
  priorityStats: readonly StatId[] | undefined,
): number {
  if (!grown || !priorityStats || priorityStats.length === 0) return 0;
  return priorityStats.reduce((sum, id) => sum + (grown[id] ? 1 : 0), 0);
}

/**
 * その Seed・レベルで、今の兵種より上がる能力が多い兵種の一覧。
 * 候補はレベル帯で絞る。各候補は騎乗動物無しに加えて、その兵種で乗れる動物
 * （親密度5固定）でも計算し、無しと結果が違う動物だけをバリアントとして持つ。
 * いずれかのバリアントの上がる数が今の兵種より多いか、優先能力の上がる数が
 * 今の兵種より多ければ推奨に入れる。
 * mount は今の兵種（比較の基準）の計算にだけ使う。
 * animalOptions を渡すと、主人公・部の条件で選択できない動物は候補から外す。
 */
export function classRecommendations(
  seedText: string | undefined,
  unitName: string,
  currentClassName: string,
  level: number,
  mount?: MountSelection | null,
  priorityStats?: readonly StatId[],
  includeDivine = false,
  animalOptions?: { kaiRoute: boolean; part3: boolean },
): ClassRecommendation[] {
  const animalChoices = (type: AnimalType) =>
    animalOptions ? availableAnimalsOfType(type, animalOptions) : animalsOfType(type);
  const current = predictGrowth(seedText, unitName, currentClassName, { mount, level });
  if (!current) return [];
  const currentCount = grownStatCount(current);
  const currentPriorityCount = priorityGrownCount(current, priorityStats);
  const results: ClassRecommendation[] = [];
  // 今の兵種で動物に乗れる場合は、乗り換えも候補にする（基準は現在の動物での結果）。
  const currentClassAnimal = CLASS_ANIMAL[currentClassName];
  if (currentClassAnimal) {
    const switchAnimals: RecommendationVariant[] = [];
    for (const animal of animalChoices(currentClassAnimal.type)) {
      const animalMount: MountSelection = { animal: animal.name, affection: 5 };
      const grown = predictGrowth(seedText, unitName, currentClassName, { level, mount: animalMount });
      if (!grown) continue;
      if (SEED_STAT_ORDER.every((id) => grown[id] === current[id])) continue;
      switchAnimals.push({
        mount: animalMount,
        grown,
        count: grownStatCount(grown),
        priorityCount: priorityGrownCount(grown, priorityStats),
      });
    }
    switchAnimals.sort((a, b) => b.count - a.count);
    const variants: RecommendationVariant[] = [
      { mount: mount ?? null, grown: current, count: currentCount, priorityCount: currentPriorityCount },
      ...switchAnimals,
    ];
    const maxCount = Math.max(...variants.map((variant) => variant.count));
    const maxPriorityCount = Math.max(...variants.map((variant) => variant.priorityCount));
    if (maxCount > currentCount || maxPriorityCount > currentPriorityCount) {
      results.push({
        className: currentClassName,
        grown: current,
        count: currentCount,
        priorityCount: currentPriorityCount,
        variants,
        maxCount,
        maxPriorityCount,
        mountSwitch: true,
      });
    }
  }
  for (const className of candidateClassNames(level, includeDivine)) {
    if (className === currentClassName) continue;
    const baseGrown = predictGrowth(seedText, unitName, className, { level });
    if (!baseGrown) continue;
    const baseCount = grownStatCount(baseGrown);
    const animalVariants: RecommendationVariant[] = [];
    const classAnimal = CLASS_ANIMAL[className];
    if (classAnimal) {
      for (const animal of animalChoices(classAnimal.type)) {
        const animalMount: MountSelection = { animal: animal.name, affection: 5 };
        const grown = predictGrowth(seedText, unitName, className, { level, mount: animalMount });
        if (!grown) continue;
        if (SEED_STAT_ORDER.every((id) => grown[id] === baseGrown[id])) continue;
        animalVariants.push({
          mount: animalMount,
          grown,
          count: grownStatCount(grown),
          priorityCount: priorityGrownCount(grown, priorityStats),
        });
      }
    }
    animalVariants.sort((a, b) => b.count - a.count);
    const variants: RecommendationVariant[] = [
      {
        mount: null,
        grown: baseGrown,
        count: baseCount,
        priorityCount: priorityGrownCount(baseGrown, priorityStats),
      },
      ...animalVariants,
    ];
    const maxCount = Math.max(...variants.map((variant) => variant.count));
    const maxPriorityCount = Math.max(...variants.map((variant) => variant.priorityCount));
    if (maxCount > currentCount || maxPriorityCount > currentPriorityCount) {
      results.push({
        className,
        grown: baseGrown,
        count: baseCount,
        priorityCount: variants[0]?.priorityCount ?? 0,
        variants,
        maxCount,
        maxPriorityCount,
      });
    }
  }
  return results.sort(
    (a, b) => b.maxCount - a.maxCount || b.maxPriorityCount - a.maxPriorityCount || b.count - a.count,
  );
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
  return seedFromPrevious(rows, rows.length);
}

/**
 * index の回の Seed を、直前で最も近い記録済み Seed から連鎖で求める。
 * 間に Seed 未設定の回があれば、その分だけ進める。前に記録済み Seed が無ければ null。
 */
export function seedFromPrevious(rows: Growth[], index: number): string | null {
  for (let j = Math.min(index, rows.length) - 1; j >= 0; j--) {
    const seed = parseSeed(rows[j]?.seed);
    if (seed !== null) return formatSeed(advanceSeed(seed, index - j));
  }
  return null;
}

/**
 * 編集中の回の兵種変更を記録へ反映する。
 * 未確定の回ならその回以降すべての記録、確定済みの回ならその回だけを変更する。
 * mount を渡すと騎乗動物もそろえる：編集中の回の動物が新しい兵種でも乗れるなら
 * 対象の回すべてに同じ動物を設定し、乗れないなら対象の回の動物を外す。
 * mount が null（編集中の回に動物がいない）なら、新しい兵種で乗れない動物だけを外す。
 */
export function applyClassChange(
  rows: Growth[],
  editing: number,
  className: string,
  mount?: MountSelection | null,
): Growth[] {
  const edited = rows[editing];
  if (!edited) return rows;
  const classAnimal = CLASS_ANIMAL[className];
  const mountAnimal = mount ? animalByName(mount.animal) : undefined;
  const mountFits = Boolean(mount && classAnimal && mountAnimal && mountAnimal.type === classAnimal.type);
  return rows.map((row, index) => {
    const inScope = edited.confirmed ? index === editing : index >= editing;
    if (!inScope) return row;
    const next: Growth = { ...row, className };
    if (mount !== undefined) {
      if (mountFits && mount) {
        next.mount = { animal: mount.animal, affection: mount.affection };
      } else if (mount) {
        delete next.mount;
      } else if (next.mount) {
        const ownAnimal = animalByName(next.mount.animal);
        if (!(classAnimal && ownAnimal && ownAnimal.type === classAnimal.type)) delete next.mount;
      }
    }
    return next;
  });
}

/** index の回の Seed だけを削除する。以降の回の Seed はそのまま残す。 */
export function removeSeedAt(rows: Growth[], index: number): Growth[] {
  if (index < 0 || index >= rows.length) return rows;
  return rows.map((row, i) => {
    if (i !== index) return row;
    const next = { ...row };
    delete next.seed;
    return next;
  });
}

/**
 * 記録は残したまま、index の回の Seed だけを1つスキップする。
 * index の Seed を削除し、それ以降の Seed を1つずつ前へずらす
 * （末尾の回の Seed は消える）。Seed の連鎖はスキップ位置で1つ飛ぶ。
 */
export function skipSeedAt(rows: Growth[], index: number): Growth[] {
  if (index < 0 || index >= rows.length) return rows;
  const next = rows.map((row) => ({ ...row }));
  for (let i = index; i < next.length; i++) {
    const row = next[i];
    if (!row) break;
    const following = next[i + 1]?.seed;
    if (following) row.seed = following;
    else delete row.seed;
  }
  return next;
}

/**
 * index の記録をスキップ（削除）する。Seed は詰め直さず、以降の回の Seed は
 * そのまま残す（ゲーム内ではスキップした回の抽選も消費されているため）。
 * 削除位置の次の回に Seed が保存されていない場合は、連鎖から導出できる値を
 * 先に固定してから削除する（距離が変わって導出値がずれるのを防ぐ）。
 */
export function skippedRecord(rows: Growth[], index: number): Growth[] {
  if (index < 0 || index >= rows.length) return rows;
  const next = rows.map((row) => ({ ...row }));
  const following = next[index + 1];
  if (following && !following.seed) {
    const derived = seedFromPrevious(rows, index + 1);
    if (derived) following.seed = derived;
  }
  next.splice(index, 1);
  return next;
}

/**
 * 編集中の回の騎乗動物の変更を記録へ反映する。
 * 未確定の回なら、その回以降の未確定の回にも同じ動物を反映する
 * （その回の兵種で乗れない動物は対象外で、元のまま残す）。
 * 確定済みの回ならその回だけ。mount が null なら対象の回の動物を外す。
 */
export function applyMountChange(
  rows: Growth[],
  editing: number,
  mount: MountSelection | null,
): Growth[] {
  const edited = rows[editing];
  if (!edited) return rows;
  const animal = mount ? animalByName(mount.animal) : undefined;
  return rows.map((row, index) => {
    const inScope = edited.confirmed ? index === editing : index >= editing && !row.confirmed;
    if (!inScope) return row;
    const next: Growth = { ...row };
    if (!mount) {
      delete next.mount;
      return next;
    }
    const info = CLASS_ANIMAL[row.className ?? "平民"];
    if (animal && info && animal.type === info.type) {
      next.mount = { animal: mount.animal, affection: mount.affection };
    }
    return next;
  });
}

/** Seed特定で探索する候補の総数（31ビット分）。 */
export const SEED_SEARCH_SPACE = 0x80000000;

/** Seed特定の観測1レベル分。grownMask は SEED_STAT_ORDER のビットで「上がった能力」を表す。 */
export type SeedObservation = {
  ratesInOrder: number[];
  target: number;
  grownMask: number;
};

export type PreparedObservation = {
  guaranteedMask: number;
  draws: { bit: number; remainder: number; weight: number }[];
  eligibleCount: number;
  target: number;
  grownMask: number;
};

export function prepareObservations(observations: SeedObservation[]): PreparedObservation[] {
  return observations.map((obs) => {
    const eligible = obs.ratesInOrder.map((rate) => Math.max(0, rate));
    return {
      guaranteedMask: eligible.reduce((mask, rate, i) => (rate >= 100 ? mask | (1 << i) : mask), 0),
      draws: eligible
        .map((rate, i) => ({ bit: 1 << i, remainder: rate % 100, weight: rate * 100 }))
        .filter((draw) => draw.remainder > 0),
      eligibleCount: eligible.filter((rate) => rate > 0).length,
      target: Math.min(obs.target, eligible.filter((rate) => rate > 0).length),
      grownMask: obs.grownMask,
    };
  });
}

/** rollLevelUp と同じ判定で、上がった能力のビットマスクだけを返す（探索用に軽量化）。 */
function rollGrownMask(seed: number, prep: PreparedObservation): number {
  const rng = initRng(seed);
  let bonusMask = 0;
  let grown = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    bonusMask = 0;
    for (const draw of prep.draws) {
      if (next31(rng) % 1_000_000 < draw.remainder * 10_000) bonusMask |= draw.bit;
    }
    grown = popcount(prep.guaranteedMask | bonusMask);
    if (grown >= Math.max(1, prep.target)) break;
  }
  while (grown < prep.target) {
    const candidates = prep.draws.filter((draw) => !((prep.guaranteedMask | bonusMask) & draw.bit));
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
  return prep.guaranteedMask | bonusMask;
}

/** 候補 Seed（最初の観測の開始 Seed）が全観測と一致するか。 */
export function matchObservations(seed: number, prepared: PreparedObservation[]): boolean {
  let current = seed;
  for (const prep of prepared) {
    if (rollGrownMask(current, prep) !== prep.grownMask) return false;
    current = stepSeed(current);
  }
  return true;
}

/** [start, end) の範囲を走査し、一致した候補 Seed を最大 limit 件まで返す。 */
export function scanSeedCandidates(
  prepared: PreparedObservation[],
  start: number,
  end: number,
  limit: number,
): number[] {
  const found: number[] = [];
  for (let seed = start; seed < end && found.length < limit; seed++) {
    if (matchObservations(seed, prepared)) found.push(seed);
  }
  return found;
}
