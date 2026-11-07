export const STATS = [
  { id: "hp", label: "HP", short: "HP" },
  { id: "str", label: "力", short: "力" },
  { id: "mag", label: "魔力", short: "魔" },
  { id: "spd", label: "速さ", short: "速" },
  { id: "skl", label: "技", short: "技" },
  { id: "def", label: "守備", short: "守" },
  { id: "res", label: "魔防", short: "防" },
  { id: "lck", label: "幸運", short: "運" },
  { id: "cha", label: "魅力", short: "魅" },
] as const;

export const STAT_LEAD = STATS.slice(0, 5);
export const STAT_REAR = STATS.slice(5);

/** Input grid: HP alone, then 力/守備, 魔力/魔防, 速さ/幸運, 技/魅力. */
export const STAT_INPUT_ROWS: StatId[][] = [
  ["hp"],
  ["str", "def"],
  ["mag", "res"],
  ["spd", "lck"],
  ["skl", "cha"],
];

/** Level after the first recorded level-up. Displays as (n-1)→n. */
export const DEFAULT_AFTER_LEVEL = 2;

export function clampAfterLevel(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_AFTER_LEVEL;
  return Math.min(99, Math.max(1, Math.round(value)));
}

export function levelEnds(afterLevel: number, index: number): { before: number; after: number } {
  const after = afterLevel + index;
  return { before: after - 1, after };
}

export function levelLabel(afterLevel: number, index: number): string {
  const { before, after } = levelEnds(afterLevel, index);
  return `${before}→${after}`;
}

export type RecordFocus = "open" | "latest";

/** Index opened when a character is selected. `open` is the lowest unconfirmed row. */
export function defaultRecordIndex(rows: Growth[], focus: RecordFocus): number | null {
  if (!rows.length) return null;
  if (focus === "latest") return rows.length - 1;
  const index = rows.findIndex((row) => !row.confirmed);
  return index >= 0 ? index : null;
}

/** While folded, keep unconfirmed rows only. */
export function visibleRecordIndexes(rows: Growth[], folded: boolean): number[] {
  if (!folded) return rows.map((_, index) => index);
  return rows.map((_, index) => index).filter((index) => {
    const row = rows[index];
    return !!row && !row.confirmed;
  });
}
export function firstOpenRow(rows: Growth[] | undefined): Growth | null {
  if (!rows?.length) return null;
  return rows.find((row) => !row.confirmed) ?? null;
}

/** Characters whose first unconfirmed row grew at most `maxGrown` stats. */
export function unitsWithOpenSparseGrowth(
  names: string[],
  records: Record<string, Growth[]>,
  maxGrown: number,
): string[] {
  if (!Number.isFinite(maxGrown)) return [];
  return names.filter((name) => {
    const row = firstOpenRow(records[name]);
    return row !== null && grownCount(row) <= maxGrown;
  });
}

export function grownCount(row: Growth): number {
  return STATS.reduce((count, stat) => count + (row[stat.id] ? 1 : 0), 0);
}

/** Characters with an unconfirmed row where `stat` did not grow. */
export function unitsMissingStat(names: string[], records: Record<string, Growth[]>, stat: StatId): string[] {
  return names.filter((name) => {
    const rows = records[name];
    if (!rows?.length) return false;
    return rows.some((row) => !row.confirmed && !row[stat]);
  });
}

/** ON confirms this row and every earlier row. OFF clears this row and every later row. */
export function applyConfirmed(levels: Growth[], index: number, on: boolean): Growth[] {
  return levels.map((row, i) => {
    if (on ? i <= index : i >= index) return { ...row, confirmed: on };
    return row;
  });
}

export type StatId = (typeof STATS)[number]["id"];

export type Growth = Record<StatId, boolean> & { confirmed: boolean };

export type Unit = {
  name: string;
  readings: string[];
};

/** Names from the カイ編 sheet, column A, in sheet order. */
export const KAI_ROSTER: Unit[] = [
  { name: "カイ", readings: ["かい"] },
  { name: "ティアラ", readings: ["てぃあら", "ていあら"] },
  { name: "ピーテル", readings: ["ぴーてる", "ぴーたー"] },
  { name: "グザラン", readings: ["ぐざらん"] },
  { name: "ウルタンド", readings: ["うるたんど"] },
  { name: "ヨーカイ", readings: ["よーかい", "ようかい"] },
  { name: "ノクチュラ", readings: ["のくちゅら", "のくつら"] },
  { name: "ミカエラ", readings: ["みかえら"] },
  { name: "マジーデ", readings: ["まじーで", "まじで"] },
  { name: "ハルヴィン", readings: ["はるゔぃん", "はるびん"] },
  { name: "ヌディーヌ", readings: ["ぬでぃーぬ", "ぬでぃぬ"] },
  { name: "ヌッツォ", readings: ["ぬっつぉ", "ぬっつお", "ぬっそ"] },
  { name: "ニネ", readings: ["にね"] },
  { name: "ナジャ", readings: ["なじゃ"] },
  { name: "セテス", readings: ["せてす"] },
  { name: "アレキサンドラ", readings: ["あれきさんどら", "あれくさんどら"] },
  { name: "ロレッタ", readings: ["ろれった"] },
  { name: "ダイトウ", readings: ["だいとう"] },
  { name: "ゴライアス", readings: ["ごらいあす"] },
  { name: "エスメラルダ", readings: ["えすめらるだ"] },
  { name: "リリアン", readings: ["りりあん"] },
  { name: "ライサンダー", readings: ["らいさんだー", "らいさんだ"] },
  { name: "フィアナ", readings: ["ふぃあな", "ふいあな"] },
  { name: "ジャスミン", readings: ["じゃすみん"] },
  { name: "シモン", readings: ["しもん"] },
  { name: "ザーコネ", readings: ["ざーこね", "ざこね"] },
  { name: "キロイカ", readings: ["きろいか"] },
  { name: "オリンピア", readings: ["おりんぴあ"] },
  { name: "イニオニ", readings: ["いにおに"] },
  { name: "ルルディヤー", readings: ["るるでぃやー", "るるでいやー"] },
  { name: "ムウ", readings: ["むう", "むー"] },
  { name: "ベンディッツ", readings: ["べんでぃっつ"] },
  { name: "ペペ", readings: ["ぺぺ", "ぺぺ"] },
  { name: "ソフィア", readings: ["そふぃあ", "そふいあ"] },
  { name: "シロッコ", readings: ["しろっこ"] },
  { name: "ディエゴ", readings: ["でぃえご", "でいえご"] },
  { name: "ダンテ", readings: ["だんて"] },
  { name: "ジェスター", readings: ["じぇすたー", "じぇすた"] },
  { name: "カターニャ", readings: ["かたーにゃ"] },
  { name: "ウーシュラ", readings: ["うーしゅら"] },
  { name: "イオ", readings: ["いお"] },
  { name: "ゲイツ", readings: ["げいつ"] },
  { name: "サラン", readings: ["さらん"] },
  { name: "トビヤス", readings: ["とびやす"] },
  { name: "バッカニア", readings: ["ばっかにあ"] },
  { name: "ファビオ", readings: ["ふぁびお"] },
  { name: "ボナパルテ", readings: ["ぼなぱるて"] },
  { name: "ディートリヒ", readings: ["でぃーとりひ", "でぃとりひ"] },
  { name: "セオドラ", readings: ["せおどら"] },
  { name: "レダ", readings: ["れだ"] },
  { name: "キリーク", readings: ["きりーく", "きりく"] },
  { name: "ネイサン", readings: ["ねいさん"] },
  { name: "ベルトラン", readings: ["べるとらん"] },
  { name: "イシュマール", readings: ["いしゅまーる", "いしゅまる"] },
  { name: "オルヘル", readings: ["おるへる"] },
  { name: "トロイア", readings: ["とろいあ"] },
  { name: "タリムーン", readings: ["たりむーん", "たりむん"] },
  { name: "アナトリア", readings: ["あなとりあ"] },
  { name: "コウカ", readings: ["こうか"] },
  { name: "セントリオン", readings: ["せんとりおん"] },
  { name: "アスワン", readings: ["あすわん"] },
  { name: "タホウニア", readings: ["たほうにあ"] },
  { name: "クラプカ", readings: ["くらぷか"] },
  { name: "アウロラ", readings: ["あうろら"] },
  { name: "スミルノス", readings: ["すみるのす"] },
  { name: "ジュラ", readings: ["じゅら"] },
];

const TRAIL =
  /^(にきりかえて|に切り替えて|をひらいて|を開いて|きりかえて|切り替えて|きりかえ|切り替え|を選択|にして|ひらいて|開いて|選択|さん|くん|ちゃん|へ|に|を)?$/;

function statFlag(row: Record<string, unknown>, id: StatId): boolean | null {
  const value = row[id];
  if (typeof value === "boolean") return value;
  if (id === "cha" && value === undefined) return false;
  return null;
}

export function sanitizeGrowth(value: unknown): Growth | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const growth = emptyGrowth();
  for (const stat of STATS) {
    const flag = statFlag(row, stat.id);
    if (flag === null) return null;
    growth[stat.id] = flag;
  }
  growth.confirmed = row.confirmed === true;
  return growth;
}

export function emptyGrowth(): Growth {
  return {
    hp: false,
    str: false,
    mag: false,
    spd: false,
    skl: false,
    def: false,
    res: false,
    lck: false,
    cha: false,
    confirmed: false,
  };
}

export function normalizeSpeech(input: string): string {
  return input
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .toLowerCase()
    .replace(/[\s　・,、。.!！?？「」『』]/g, "")
    .replace(/^[ー]/, "")
    .replace(/^(えー|あのー|あの|えっと|はい)/, "");
}

export function skipLevel(levels: Growth[], index: number): Growth[] {
  if (index < 0 || index >= levels.length) return levels;
  return levels.filter((_, i) => i !== index);
}

export function growthRate(levels: Growth[], id: StatId): { hits: number; total: number } {
  return {
    hits: levels.reduce((n, row) => n + (row[id] ? 1 : 0), 0),
    total: levels.length,
  };
}

export function matchSpokenName(
  transcript: string,
  units: Unit[],
): { unique: string | null; options: string[] } {
  const said = normalizeSpeech(transcript);
  if (!said) return { unique: null, options: [] };

  const scored = units
    .map((unit) => {
      const readings = [unit.name, ...unit.readings].map(normalizeSpeech);
      let best = 0;
      for (const reading of readings) {
        if (!reading) continue;
        if (said === reading) best = Math.max(best, 1000 + reading.length);
        else if (said.startsWith(reading) && TRAIL.test(said.slice(reading.length))) {
          best = Math.max(best, 800 + reading.length);
        }
      }
      return { name: unit.name, best };
    })
    .filter((row) => row.best > 0)
    .sort((a, b) => b.best - a.best || b.name.length - a.name.length);

  if (scored.length === 0) return { unique: null, options: [] };
  const top = scored[0]?.best ?? 0;
  const leaders = scored.filter((row) => row.best === top).map((row) => row.name);
  if (leaders.length === 1) return { unique: leaders[0] ?? null, options: leaders };
  return { unique: null, options: leaders };
}

export function matchesQuery(unit: Unit, query: string): boolean {
  const q = normalizeSpeech(query);
  if (!q) return true;
  const hay = [unit.name, ...unit.readings].map(normalizeSpeech);
  return hay.some((value) => value.includes(q));
}

function tableCell(value: string, separator: string): string {
  if (separator === "," && /[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export function growthTable(
  records: Record<string, Growth[]>,
  order: string[],
  separator: "," | "\t",
  bases: Record<string, number> = {},
): string {
  const header = ["キャラ", "回", "レベル", "確定", ...STATS.map((stat) => stat.label)];
  const lines = [header.map((cell) => tableCell(cell, separator)).join(separator)];
  const names = [...order, ...Object.keys(records).filter((name) => !order.includes(name))];
  for (const name of names) {
    const rows = records[name] ?? [];
    const afterLevel = clampAfterLevel(bases[name] ?? DEFAULT_AFTER_LEVEL);
    rows.forEach((row, index) => {
      const cells = [
        name,
        String(index + 1),
        levelLabel(afterLevel, index),
        row.confirmed ? "1" : "0",
        ...STATS.map((stat) => (row[stat.id] ? "1" : "0")),
      ];
      lines.push(cells.map((cell) => tableCell(cell, separator)).join(separator));
    });
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
