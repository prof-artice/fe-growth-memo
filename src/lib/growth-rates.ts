/**
 * 成長率マスタデータ。FEFWRNGSolver (rusted-coil) v1.2.2 の
 * UnitGrowthCatalog.cs / ClassGrowthCatalog.cs から移植した値。
 * 数値は能力順ではなく StatId キーのレコードで保持する。
 * 名前はこのアプリの名簿に合わせ、イシュマール（男/女・同値）を「イシュマール」に統合し、
 * 「平民・貴族」は「平民」として登録する。
 * 個人成長率の保証フラグは「第3部より前で最低2種の上昇保証があるか」。
 * アンナはFEFWRNGSolverにデータが無いため、実測値（平民時＝個人成長率）を登録している。
 */
import type { StatId } from "./growth.ts";

export type GrowthRates = Record<StatId, number>;

export type UnitGrowthInfo = { rates: GrowthRates; guarantee: boolean };

export const UNIT_GROWTH: Record<string, UnitGrowthInfo> = {
  イシュマール: {
    rates: { hp: 50, str: 45, mag: 45, spd: 45, skl: 45, def: 35, res: 35, lck: 40, cha: 50 },
    guarantee: false,
  },
  カイ: {
    rates: { hp: 45, str: 45, mag: 40, spd: 45, skl: 45, def: 35, res: 35, lck: 40, cha: 40 },
    guarantee: true,
  },
  ディートリヒ: {
    rates: { hp: 50, str: 45, mag: 30, spd: 50, skl: 60, def: 40, res: 30, lck: 50, cha: 60 },
    guarantee: true,
  },
  セオドラ: {
    rates: { hp: 70, str: 50, mag: 30, spd: 40, skl: 40, def: 40, res: 30, lck: 30, cha: 50 },
    guarantee: true,
  },
  レダ: {
    rates: { hp: 40, str: 35, mag: 35, spd: 65, skl: 50, def: 30, res: 35, lck: 25, cha: 55 },
    guarantee: true,
  },
  ティアラ: {
    rates: { hp: 30, str: 25, mag: 45, spd: 35, skl: 40, def: 20, res: 40, lck: 50, cha: 45 },
    guarantee: true,
  },
  ピーテル: {
    rates: { hp: 40, str: 35, mag: 20, spd: 45, skl: 60, def: 30, res: 25, lck: 35, cha: 30 },
    guarantee: true,
  },
  ウルタンド: {
    rates: { hp: 45, str: 40, mag: 40, spd: 35, skl: 40, def: 35, res: 45, lck: 55, cha: 50 },
    guarantee: true,
  },
  ファビオ: {
    rates: { hp: 40, str: 25, mag: 50, spd: 35, skl: 40, def: 30, res: 45, lck: 35, cha: 30 },
    guarantee: true,
  },
  エスメラルダ: {
    rates: { hp: 55, str: 55, mag: 20, spd: 35, skl: 35, def: 45, res: 25, lck: 35, cha: 30 },
    guarantee: true,
  },
  ミカエラ: {
    rates: { hp: 50, str: 45, mag: 30, spd: 40, skl: 35, def: 40, res: 25, lck: 30, cha: 40 },
    guarantee: true,
  },
  ボナパルテ: {
    rates: { hp: 35, str: 35, mag: 45, spd: 40, skl: 50, def: 30, res: 40, lck: 35, cha: 40 },
    guarantee: true,
  },
  トビヤス: {
    rates: { hp: 55, str: 60, mag: 15, spd: 25, skl: 30, def: 45, res: 20, lck: 40, cha: 35 },
    guarantee: true,
  },
  リリアン: {
    rates: { hp: 35, str: 35, mag: 30, spd: 40, skl: 55, def: 30, res: 35, lck: 50, cha: 25 },
    guarantee: true,
  },
  ライサンダー: {
    rates: { hp: 45, str: 40, mag: 25, spd: 50, skl: 35, def: 40, res: 25, lck: 30, cha: 30 },
    guarantee: true,
  },
  バッカニア: {
    rates: { hp: 50, str: 50, mag: 20, spd: 25, skl: 40, def: 45, res: 20, lck: 30, cha: 35 },
    guarantee: true,
  },
  シロッコ: {
    rates: { hp: 40, str: 40, mag: 40, spd: 45, skl: 50, def: 35, res: 35, lck: 50, cha: 45 },
    guarantee: true,
  },
  オリンピア: {
    rates: { hp: 35, str: 35, mag: 50, spd: 35, skl: 35, def: 30, res: 40, lck: 40, cha: 40 },
    guarantee: true,
  },
  ムウ: {
    rates: { hp: 50, str: 50, mag: 25, spd: 50, skl: 50, def: 40, res: 30, lck: 30, cha: 40 },
    guarantee: true,
  },
  ベルトラン: {
    rates: { hp: 50, str: 55, mag: 15, spd: 45, skl: 50, def: 45, res: 20, lck: 30, cha: 50 },
    guarantee: true,
  },
  タリムーン: {
    rates: { hp: 45, str: 40, mag: 45, spd: 40, skl: 45, def: 35, res: 40, lck: 60, cha: 50 },
    guarantee: true,
  },
  オルヘル: {
    rates: { hp: 30, str: 60, mag: 45, spd: 10, skl: 20, def: 60, res: 60, lck: 20, cha: 60 },
    guarantee: true,
  },
  アナトリア: {
    rates: { hp: 40, str: 35, mag: 50, spd: 50, skl: 45, def: 35, res: 40, lck: 40, cha: 50 },
    guarantee: true,
  },
  セントリオン: {
    rates: { hp: 45, str: 45, mag: 25, spd: 40, skl: 50, def: 50, res: 30, lck: 30, cha: 30 },
    guarantee: false,
  },
  トロイア: {
    rates: { hp: 40, str: 45, mag: 45, spd: 50, skl: 40, def: 30, res: 30, lck: 30, cha: 30 },
    guarantee: false,
  },
  コウカ: {
    rates: { hp: 40, str: 30, mag: 45, spd: 45, skl: 45, def: 30, res: 45, lck: 30, cha: 40 },
    guarantee: false,
  },
  ゲイツ: {
    rates: { hp: 50, str: 50, mag: 20, spd: 40, skl: 45, def: 45, res: 25, lck: 40, cha: 45 },
    guarantee: true,
  },
  ウーシュラ: {
    rates: { hp: 40, str: 35, mag: 35, spd: 50, skl: 50, def: 35, res: 30, lck: 40, cha: 45 },
    guarantee: true,
  },
  ディエゴ: {
    rates: { hp: 45, str: 40, mag: 20, spd: 45, skl: 60, def: 35, res: 20, lck: 35, cha: 30 },
    guarantee: true,
  },
  サラン: {
    rates: { hp: 35, str: 30, mag: 45, spd: 35, skl: 50, def: 30, res: 45, lck: 35, cha: 40 },
    guarantee: true,
  },
  ダンテ: {
    rates: { hp: 30, str: 30, mag: 45, spd: 40, skl: 40, def: 20, res: 40, lck: 45, cha: 30 },
    guarantee: true,
  },
  シモン: {
    rates: { hp: 50, str: 50, mag: 20, spd: 35, skl: 40, def: 40, res: 25, lck: 50, cha: 35 },
    guarantee: true,
  },
  ニネ: {
    rates: { hp: 45, str: 45, mag: 35, spd: 35, skl: 45, def: 35, res: 45, lck: 50, cha: 40 },
    guarantee: true,
  },
  ナジャ: {
    rates: { hp: 45, str: 45, mag: 25, spd: 45, skl: 50, def: 35, res: 25, lck: 30, cha: 25 },
    guarantee: true,
  },
  グザラン: {
    rates: { hp: 45, str: 45, mag: 20, spd: 50, skl: 45, def: 35, res: 20, lck: 45, cha: 30 },
    guarantee: true,
  },
  ヌディーヌ: {
    rates: { hp: 45, str: 40, mag: 30, spd: 45, skl: 40, def: 30, res: 25, lck: 35, cha: 35 },
    guarantee: true,
  },
  イオ: {
    rates: { hp: 45, str: 40, mag: 25, spd: 35, skl: 45, def: 40, res: 25, lck: 35, cha: 35 },
    guarantee: true,
  },
  カターニャ: {
    rates: { hp: 35, str: 35, mag: 35, spd: 55, skl: 50, def: 30, res: 35, lck: 40, cha: 45 },
    guarantee: true,
  },
  ベンディッツ: {
    rates: { hp: 50, str: 35, mag: 20, spd: 35, skl: 50, def: 35, res: 25, lck: 30, cha: 35 },
    guarantee: true,
  },
  アレキサンドラ: {
    rates: { hp: 30, str: 35, mag: 35, spd: 55, skl: 45, def: 30, res: 40, lck: 50, cha: 50 },
    guarantee: true,
  },
  ノクチュラ: {
    rates: { hp: 50, str: 45, mag: 20, spd: 45, skl: 40, def: 40, res: 20, lck: 35, cha: 30 },
    guarantee: true,
  },
  ヨーカイ: {
    rates: { hp: 50, str: 35, mag: 40, spd: 35, skl: 35, def: 30, res: 40, lck: 40, cha: 25 },
    guarantee: true,
  },
  ソフィア: {
    rates: { hp: 35, str: 30, mag: 45, spd: 30, skl: 40, def: 25, res: 40, lck: 30, cha: 40 },
    guarantee: true,
  },
  ヌッツォ: {
    rates: { hp: 50, str: 50, mag: 15, spd: 55, skl: 45, def: 20, res: 15, lck: 25, cha: 35 },
    guarantee: true,
  },
  マジーデ: {
    rates: { hp: 65, str: 50, mag: 15, spd: 20, skl: 30, def: 40, res: 10, lck: 25, cha: 5 },
    guarantee: true,
  },
  ザーコネ: {
    rates: { hp: 40, str: 30, mag: 20, spd: 35, skl: 60, def: 30, res: 25, lck: 30, cha: 15 },
    guarantee: true,
  },
  ゴライアス: {
    rates: { hp: 55, str: 60, mag: 5, spd: 15, skl: 30, def: 50, res: 20, lck: 35, cha: 20 },
    guarantee: true,
  },
  ジェスター: {
    rates: { hp: 40, str: 35, mag: 15, spd: 60, skl: 45, def: 35, res: 25, lck: 40, cha: 40 },
    guarantee: true,
  },
  ルルディヤー: {
    rates: { hp: 40, str: 35, mag: 20, spd: 55, skl: 45, def: 30, res: 20, lck: 30, cha: 30 },
    guarantee: true,
  },
  フィアナ: {
    rates: { hp: 30, str: 35, mag: 55, spd: 30, skl: 40, def: 20, res: 45, lck: 25, cha: 40 },
    guarantee: true,
  },
  ダイトウ: {
    rates: { hp: 50, str: 55, mag: 20, spd: 30, skl: 35, def: 45, res: 20, lck: 25, cha: 30 },
    guarantee: true,
  },
  ハルヴィン: {
    rates: { hp: 35, str: 35, mag: 30, spd: 45, skl: 60, def: 30, res: 25, lck: 40, cha: 35 },
    guarantee: true,
  },
  セテス: {
    rates: { hp: 45, str: 45, mag: 30, spd: 40, skl: 45, def: 40, res: 35, lck: 30, cha: 50 },
    guarantee: true,
  },
  ロレッタ: {
    rates: { hp: 35, str: 35, mag: 35, spd: 55, skl: 40, def: 30, res: 40, lck: 30, cha: 30 },
    guarantee: true,
  },
  ネイサン: {
    rates: { hp: 55, str: 60, mag: 15, spd: 25, skl: 60, def: 45, res: 15, lck: 25, cha: 30 },
    guarantee: false,
  },
  キリーク: {
    rates: { hp: 45, str: 50, mag: 15, spd: 60, skl: 50, def: 35, res: 20, lck: 30, cha: 35 },
    guarantee: false,
  },
  ジャスミン: {
    rates: { hp: 50, str: 40, mag: 20, spd: 30, skl: 45, def: 45, res: 25, lck: 40, cha: 45 },
    guarantee: true,
  },
  キロイカ: {
    rates: { hp: 55, str: 40, mag: 15, spd: 55, skl: 50, def: 30, res: 15, lck: 30, cha: 25 },
    guarantee: true,
  },
  イニオニ: {
    rates: { hp: 40, str: 50, mag: 20, spd: 35, skl: 40, def: 40, res: 30, lck: 40, cha: 30 },
    guarantee: true,
  },
  ペペ: {
    rates: { hp: 30, str: 30, mag: 25, spd: 60, skl: 45, def: 30, res: 30, lck: 45, cha: 30 },
    guarantee: true,
  },
  アスワン: {
    rates: { hp: 40, str: 35, mag: 10, spd: 40, skl: 50, def: 30, res: 15, lck: 30, cha: 20 },
    guarantee: false,
  },
  タホウニア: {
    rates: { hp: 65, str: 50, mag: 5, spd: 20, skl: 40, def: 45, res: 35, lck: 20, cha: 40 },
    guarantee: false,
  },
  クラプカ: {
    rates: { hp: 40, str: 40, mag: 10, spd: 25, skl: 45, def: 50, res: 15, lck: 25, cha: 35 },
    guarantee: false,
  },
  アンナ: {
    rates: { hp: 35, str: 35, mag: 35, spd: 40, skl: 40, def: 30, res: 35, lck: 50, cha: 35 },
    guarantee: true,
  },
};

export const CLASS_GROWTH: Record<string, GrowthRates> = {
  平民: { hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 },
  闘士: { hp: 10, str: 10, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0 },
  猟兵: { hp: 10, str: 0, mag: 0, spd: 10, skl: 10, def: 0, res: 0, lck: 0, cha: 0 },
  兵士: { hp: 10, str: 5, mag: 0, spd: -5, skl: 5, def: 10, res: 0, lck: 0, cha: 0 },
  飛駝兵: { hp: 10, str: 0, mag: 0, spd: 10, skl: 0, def: 0, res: 5, lck: 5, cha: 0 },
  呪い師: { hp: 5, str: -5, mag: 15, spd: 0, skl: 5, def: -5, res: 10, lck: 0, cha: 0 },
  剣士: { hp: 10, str: 0, mag: 0, spd: 15, skl: 10, def: 0, res: 0, lck: 5, cha: 5 },
  ブリガンド: { hp: 15, str: 15, mag: -5, spd: 5, skl: 0, def: 5, res: 0, lck: 0, cha: 5 },
  セスタス: { hp: 15, str: 10, mag: -5, spd: 10, skl: 5, def: 10, res: 0, lck: 0, cha: 5 },
  アーチャー: { hp: 10, str: 0, mag: 0, spd: 10, skl: 15, def: 5, res: 0, lck: 5, cha: 5 },
  ローグ: { hp: 10, str: 0, mag: 0, spd: 15, skl: 10, def: 0, res: 5, lck: 5, cha: 0 },
  重装歩兵: { hp: 10, str: 10, mag: -5, spd: -5, skl: 5, def: 25, res: -5, lck: 0, cha: 5 },
  軽騎兵: { hp: 10, str: 5, mag: -5, spd: 5, skl: 0, def: 5, res: 0, lck: 5, cha: 10 },
  戦車兵: { hp: 10, str: 5, mag: -5, spd: -5, skl: 15, def: 10, res: 0, lck: 5, cha: 10 },
  騎甲駝兵: { hp: 10, str: 0, mag: -5, spd: 10, skl: 5, def: 10, res: 0, lck: 5, cha: 5 },
  天翼兵: { hp: 10, str: 0, mag: 5, spd: 0, skl: 5, def: 5, res: 5, lck: 5, cha: 10 },
  シャーマン: { hp: 5, str: -5, mag: 15, spd: 10, skl: 10, def: -10, res: 10, lck: 10, cha: 0 },
  プリースト: { hp: 5, str: -5, mag: 10, spd: 5, skl: 5, def: -10, res: 15, lck: 15, cha: 10 },
  シドー: { hp: 10, str: 5, mag: 0, spd: 15, skl: 10, def: 0, res: -5, lck: 5, cha: 5 },
  ウォーリアー: { hp: 20, str: 20, mag: -5, spd: 0, skl: 0, def: 5, res: -5, lck: 0, cha: 5 },
  鍛冶師: { hp: 15, str: 10, mag: 10, spd: 0, skl: 5, def: 10, res: 10, lck: 0, cha: 5 },
  スナイパー: { hp: 10, str: 5, mag: 0, spd: 10, skl: 20, def: 5, res: 5, lck: 5, cha: 5 },
  フォレストナイト: { hp: 10, str: 5, mag: 0, spd: 10, skl: 10, def: 5, res: 5, lck: 5, cha: 5 },
  レンジャー: { hp: 10, str: 5, mag: 0, spd: 15, skl: 15, def: 0, res: 10, lck: 15, cha: 0 },
  ガーディアン: { hp: 10, str: 10, mag: 0, spd: 0, skl: 5, def: 10, res: 15, lck: 5, cha: 5 },
  ヘヴィアーマー: { hp: 15, str: 15, mag: -5, spd: -10, skl: 5, def: 30, res: -10, lck: 0, cha: 5 },
  バーディンガー: { hp: 10, str: 10, mag: -5, spd: 0, skl: 0, def: 5, res: 10, lck: 5, cha: 10 },
  カタフラクト: { hp: 15, str: 15, mag: -5, spd: -10, skl: 0, def: 10, res: -5, lck: 0, cha: 5 },
  戦象兵: { hp: 20, str: 10, mag: -5, spd: -10, skl: 20, def: 15, res: -5, lck: 5, cha: 10 },
  カラドリオス: { hp: 15, str: 0, mag: 10, spd: 10, skl: 5, def: 10, res: 10, lck: 5, cha: 5 },
  ドラグーン: { hp: 15, str: 5, mag: 0, spd: 5, skl: 0, def: 10, res: 10, lck: 10, cha: 5 },
  ウァテス: { hp: 10, str: -5, mag: 20, spd: 5, skl: 15, def: -10, res: 15, lck: 10, cha: 0 },
  ビショップ: { hp: 10, str: -5, mag: 15, spd: 0, skl: 5, def: -10, res: 20, lck: 20, cha: 10 },
  トルバドール: { hp: 10, str: 0, mag: 15, spd: 0, skl: 5, def: 5, res: 15, lck: 15, cha: 10 },
  踊り子: { hp: 15, str: 5, mag: 0, spd: 25, skl: 10, def: 0, res: 5, lck: 10, cha: 20 },
  ソードマスター: { hp: 15, str: 10, mag: 0, spd: 20, skl: 15, def: 0, res: 0, lck: 5, cha: 5 },
  ハイエピタフ: { hp: 10, str: 15, mag: 15, spd: 10, skl: 5, def: 5, res: 5, lck: 5, cha: 5 },
  バトルマスター: { hp: 25, str: 25, mag: -5, spd: 5, skl: -5, def: 10, res: -5, lck: -5, cha: 5 },
  バトルモンク: { hp: 15, str: 10, mag: 0, spd: 15, skl: 0, def: 5, res: 15, lck: 5, cha: 5 },
  マスターアーチ: { hp: 15, str: 5, mag: 0, spd: 15, skl: 20, def: 5, res: 5, lck: 5, cha: 5 },
  ボウナイト: { hp: 10, str: 10, mag: 0, spd: 15, skl: 10, def: 5, res: 0, lck: 5, cha: 5 },
  シャドーシーカー: { hp: 15, str: 5, mag: 0, spd: 25, skl: 15, def: 0, res: 10, lck: 15, cha: 0 },
  ホーリーランサー: { hp: 15, str: 15, mag: 0, spd: 5, skl: 5, def: 10, res: 15, lck: 5, cha: 5 },
  フォートレス: { hp: 25, str: 20, mag: -5, spd: -15, skl: 5, def: 30, res: -10, lck: 0, cha: 5 },
  オリハルディア: { hp: 15, str: 15, mag: -5, spd: 5, skl: 0, def: 5, res: 5, lck: 5, cha: 10 },
  グレートナイト: { hp: 20, str: 20, mag: -5, spd: -10, skl: 0, def: 15, res: -10, lck: 0, cha: 5 },
  聖天翼兵: { hp: 15, str: 5, mag: -5, spd: 10, skl: 5, def: 5, res: 15, lck: 15, cha: 10 },
  ドラゴンマスター: { hp: 15, str: 5, mag: 0, spd: 5, skl: 0, def: 10, res: 10, lck: 10, cha: 5 },
  ドルイド: { hp: 10, str: -5, mag: 30, spd: 10, skl: 15, def: -10, res: 20, lck: 10, cha: 0 },
  ワイズマン: { hp: 10, str: -5, mag: 20, spd: 5, skl: 0, def: -10, res: 25, lck: 20, cha: 10 },
  ヴァルキュリウム: { hp: 10, str: 0, mag: 15, spd: 5, skl: 5, def: 5, res: 10, lck: 15, cha: 10 },
  "ザ・ブレイド": { hp: 15, str: 10, mag: 10, spd: 20, skl: 20, def: 5, res: 5, lck: 5, cha: 10 },
  "ジ・アプサラス": { hp: 15, str: 5, mag: 10, spd: 25, skl: 15, def: 5, res: 5, lck: 10, cha: 30 },
  "ジ・エターナル": { hp: 30, str: 30, mag: 0, spd: 10, skl: 0, def: 15, res: 0, lck: 0, cha: 10 },
  "ザ・ゴッドハンド": {
    hp: 15,
    str: 10,
    mag: 10,
    spd: 15,
    skl: 5,
    def: 10,
    res: 15,
    lck: 5,
    cha: 10,
  },
  "ザ・カラミティ": { hp: 15, str: 5, mag: 15, spd: 25, skl: 20, def: 5, res: 15, lck: 15, cha: 5 },
  "ザ・トライデント": {
    hp: 15,
    str: 15,
    mag: 5,
    spd: 10,
    skl: 10,
    def: 15,
    res: 15,
    lck: 5,
    cha: 10,
  },
  "ザ・キャバリアー": {
    hp: 20,
    str: 15,
    mag: 5,
    spd: 10,
    skl: 10,
    def: 15,
    res: 10,
    lck: 5,
    cha: 15,
  },
  "ジ・アヴァタール": {
    hp: 10,
    str: -5,
    mag: 30,
    spd: 10,
    skl: 5,
    def: -5,
    res: 30,
    lck: 20,
    cha: 10,
  },
};

/** 兵種の階級（FEFWRNGSolverの ClassTier に対応）。 */
export const CLASS_TIER: Record<string, string> = {
  "平民": "初級",
  "闘士": "初級",
  "猟兵": "初級",
  "兵士": "初級",
  "飛駝兵": "初級",
  "呪い師": "初級",
  "剣士": "中級",
  "ブリガンド": "中級",
  "セスタス": "中級",
  "アーチャー": "中級",
  "ローグ": "中級",
  "重装歩兵": "中級",
  "軽騎兵": "中級",
  "戦車兵": "中級",
  "騎甲駝兵": "中級",
  "天翼兵": "中級",
  "シャーマン": "中級",
  "プリースト": "中級",
  "シドー": "上級",
  "ウォーリアー": "上級",
  "鍛冶師": "上級",
  "スナイパー": "上級",
  "フォレストナイト": "上級",
  "レンジャー": "上級",
  "ガーディアン": "上級",
  "ヘヴィアーマー": "上級",
  "バーディンガー": "上級",
  "カタフラクト": "上級",
  "戦象兵": "上級",
  "カラドリオス": "上級",
  "ドラグーン": "上級",
  "ウァテス": "上級",
  "ビショップ": "上級",
  "トルバドール": "上級",
  "踊り子": "上級",
  "ソードマスター": "最上級",
  "ハイエピタフ": "最上級",
  "バトルマスター": "最上級",
  "バトルモンク": "最上級",
  "マスターアーチ": "最上級",
  "ボウナイト": "最上級",
  "シャドーシーカー": "最上級",
  "ホーリーランサー": "最上級",
  "フォートレス": "最上級",
  "オリハルディア": "最上級",
  "グレートナイト": "最上級",
  "聖天翼兵": "最上級",
  "ドラゴンマスター": "最上級",
  "ドルイド": "最上級",
  "ワイズマン": "最上級",
  "ヴァルキュリウム": "最上級",
  "ザ・ブレイド": "神将",
  "ジ・アプサラス": "神将",
  "ジ・エターナル": "神将",
  "ザ・ゴッドハンド": "神将",
  "ザ・カラミティ": "神将",
  "ザ・トライデント": "神将",
  "ザ・キャバリアー": "神将",
  "ジ・アヴァタール": "神将",
};
