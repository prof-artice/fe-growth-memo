/**
 * 騎乗動物マスタデータ。FEFWRNGSolver (rusted-coil) v1.2.2 の
 * AnimalGrowthCatalog.cs / ClassGrowthCatalog.cs から移植した値。
 * 各動物は親密度（友好度）0～5の6段階の成長率補正を持つ。
 * 兵種ごとに騎乗できる動物の種類が決まっており、戦車兵だけ動物補正が2倍になる。
 */
import type { GrowthRates } from "./growth-rates.ts";

export type AnimalType = "Horse" | "Ornius" | "Pegasus" | "Bau" | "Elephant";

export const ANIMAL_TYPE_LABEL: Record<AnimalType, string> = {
  Horse: "馬",
  Ornius: "オルニウス",
  Pegasus: "ペガサス",
  Bau: "バウ",
  Elephant: "象",
};

export type AnimalInfo = { name: string; type: AnimalType; bonds: GrowthRates[] };

export const ANIMALS: AnimalInfo[] = [
  { name: "野生の馬", type: "Horse", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 5, lck: 0, cha: 0 }] },
  { name: "汗血馬", type: "Horse", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 5, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 5, mag: 0, spd: 0, skl: 5, def: 10, res: 0, lck: 0, cha: 0 }] },
  { name: "黒馬", type: "Horse", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 5, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 5, mag: 0, spd: 10, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "モノケロース", type: "Horse", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 10, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 0, res: 10, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 0, res: 10, lck: 0, cha: 0 }] },
  { name: "ロシナン", type: "Horse", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 5, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 5, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 10, res: 5, lck: 0, cha: 0 }] },
  { name: "ロシナンの兄弟", type: "Horse", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 5, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 5, res: 5, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 5, skl: 5, def: 10, res: 5, lck: 0, cha: 0 }] },
  { name: "野生のオルニウス", type: "Ornius", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 10, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 10, skl: 15, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "白羽のオルニウス", type: "Ornius", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 10, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 0, res: 10, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 5, def: 0, res: 15, lck: 0, cha: 0 }] },
  { name: "メガニウス", type: "Ornius", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 10, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 15, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 5, def: 15, res: 0, lck: 0, cha: 0 }] },
  { name: "赤羽のメガニウス", type: "Ornius", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 15, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }] },
  { name: "マジニウス", type: "Ornius", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 5, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 10, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 10, spd: 0, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 15, spd: 0, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "黒羽のマジニウス", type: "Ornius", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 5, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 5, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 10, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 10, spd: 10, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "野生のペガサス", type: "Pegasus", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 10, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 10, skl: 0, def: 0, res: 10, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 15, skl: 0, def: 0, res: 10, lck: 0, cha: 0 }] },
  { name: "ダークペガサス", type: "Pegasus", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 5, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 10, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 10, spd: 10, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 15, spd: 10, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "ファルコン", type: "Pegasus", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 10, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 10, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 15, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 15, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "レッドファルコン", type: "Pegasus", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 10, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "ブーケパラス", type: "Pegasus", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 10, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 15, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 15, skl: 0, def: 0, res: 10, lck: 0, cha: 0 }] },
  { name: "ブーケパラスの子", type: "Pegasus", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 10, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 15, skl: 0, def: 0, res: 5, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 15, skl: 0, def: 0, res: 10, lck: 0, cha: 0 }] },
  { name: "野生のバウ", type: "Bau", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 5, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 5, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "レッドバウ", type: "Bau", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 0, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 15, mag: 0, spd: 0, skl: 10, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "ブラックバウ", type: "Bau", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 5, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 5, mag: 0, spd: 10, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 10, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 10, mag: 0, spd: 15, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }] },
  { name: "サラミス戦象", type: "Elephant", bonds: [{ hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 0, res: 0, lck: 0, cha: 0 }, { hp: 0, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 0, cha: 0 }, { hp: 5, str: 0, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 5, cha: 0 }, { hp: 5, str: 5, mag: 0, spd: 0, skl: 5, def: 5, res: 0, lck: 5, cha: 0 }] },
];

export type ClassAnimalInfo = { type: AnimalType; multiplier: number };

export const CLASS_ANIMAL: Record<string, ClassAnimalInfo> = {
  "飛駝兵": { type: "Ornius", multiplier: 1 },
  "軽騎兵": { type: "Horse", multiplier: 1 },
  "戦車兵": { type: "Horse", multiplier: 2 },
  "騎甲駝兵": { type: "Ornius", multiplier: 1 },
  "天翼兵": { type: "Pegasus", multiplier: 1 },
  "フォレストナイト": { type: "Horse", multiplier: 1 },
  "バーディンガー": { type: "Horse", multiplier: 1 },
  "カタフラクト": { type: "Horse", multiplier: 1 },
  "戦象兵": { type: "Elephant", multiplier: 1 },
  "カラドリオス": { type: "Ornius", multiplier: 1 },
  "ドラグーン": { type: "Bau", multiplier: 1 },
  "トルバドール": { type: "Horse", multiplier: 1 },
  "ハイエピタフ": { type: "Horse", multiplier: 1 },
  "ボウナイト": { type: "Horse", multiplier: 1 },
  "オリハルディア": { type: "Horse", multiplier: 1 },
  "グレートナイト": { type: "Horse", multiplier: 1 },
  "聖天翼兵": { type: "Pegasus", multiplier: 1 },
  "ドラゴンマスター": { type: "Bau", multiplier: 1 },
  "ヴァルキュリウム": { type: "Horse", multiplier: 1 },
  "ザ・キャバリアー": { type: "Horse", multiplier: 1 },
};

export function animalByName(name: string): AnimalInfo | null {
  return ANIMALS.find((animal) => animal.name === name) ?? null;
}

export function animalsOfType(type: AnimalType): AnimalInfo[] {
  return ANIMALS.filter((animal) => animal.type === type);
}
