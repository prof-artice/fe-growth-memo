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

export type StatValues = Partial<Record<StatId, number>>;

export function clampStatValue(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(999, Math.max(0, Math.round(value)));
}

/** Stat value coming into this record. `start` is the value before the lowest record. */
export function statBefore(start: number | null | undefined, rows: Growth[], index: number, id: StatId): number | null {
  if (start === null || start === undefined || !Number.isFinite(start)) return null;
  let value = start;
  for (let i = 0; i < index; i++) if (rows[i]?.[id]) value += 1;
  return value;
}

/** Grown stats show `12 → 13`. Others show the value before this record. */
export function statChangeLabel(before: number | null, grew: boolean): string {
  if (before === null) return grew ? "伸びた" : "—";
  return grew ? `${before} → ${before + 1}` : String(before);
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
/** The nth unconfirmed row, counting from the lowest level. `nth` starts at 1. */
export function nthOpenRow(rows: Growth[] | undefined, nth: number): Growth | null {
  if (!rows?.length || !Number.isFinite(nth) || nth < 1) return null;
  let seen = 0;
  for (const row of rows) {
    if (row.confirmed) continue;
    seen += 1;
    if (seen === Math.round(nth)) return row;
  }
  return null;
}

/** Characters whose nth unconfirmed row grew at most `maxGrown` stats. */
export function unitsWithOpenSparseGrowth(
  names: string[],
  records: Record<string, Growth[]>,
  nth: number,
  maxGrown: number,
): string[] {
  if (!Number.isFinite(nth) || !Number.isFinite(maxGrown)) return [];
  return names.filter((name) => {
    const row = nthOpenRow(records[name], nth);
    return row !== null && grownCount(row) <= maxGrown;
  });
}

export function grownCount(row: Growth): number {
  return STATS.reduce((count, stat) => count + (row[stat.id] ? 1 : 0), 0);
}

/** Characters who have records, and none of those records are unconfirmed. */
export function unitsWithNoOpenGrowth(names: string[], records: Record<string, Growth[]>): string[] {
  return names.filter((name) => {
    const rows = records[name];
    return !!rows?.length && rows.every((row) => row.confirmed);
  });
}
export function unitsMissingStat(names: string[], records: Record<string, Growth[]>, stat: StatId): string[] {
  return names.filter((name) => {
    const rows = records[name];
    if (!rows?.length) return false;
    return rows.some((row) => !row.confirmed && !row[stat]);
  });
}

/** Roster order, with any saved order applied and unknown names kept at the end. */
export function orderUnits(units: Unit[], order: string[]): Unit[] {
  const byName = new Map(units.map((unit) => [unit.name, unit]));
  const seen = new Set<string>();
  const ranked: Unit[] = [];
  for (const name of order) {
    const unit = byName.get(name);
    if (!unit || seen.has(name)) continue;
    seen.add(name);
    ranked.push(unit);
  }
  for (const unit of units) {
    if (seen.has(unit.name)) continue;
    ranked.push(unit);
  }
  return ranked;
}
export function applyConfirmed(levels: Growth[], index: number, on: boolean): Growth[] {
  return levels.map((row, i) => {
    if (on ? i <= index : i >= index) return { ...row, confirmed: on };
    return row;
  });
}

export type StatId = (typeof STATS)[number]["id"];

export type Growth = Record<StatId, boolean> & {
  confirmed: boolean;
  seed?: string;
  className?: string;
  mount?: { animal: string; affection: number };
};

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
  // Growth seed: 16進8桁の文字列だけを残し、大文字・ゼロ埋めにそろえる。
  if (typeof row.seed === "string" && /^[0-9A-Fa-f]{8}$/.test(row.seed.trim())) {
    growth.seed = row.seed.trim().toUpperCase();
  }
  // その回に記録した兵種名。未設定・既存データは呼び出し側で平民扱いにする。
  if (typeof row.className === "string" && row.className.trim().length > 0 && row.className.trim().length <= 32) {
    growth.className = row.className.trim();
  }
  // その回の騎乗動物（名前と親密度）。形だけを検証し、実在チェックは利用側で行う。
  if (typeof row.mount === "object" && row.mount !== null) {
    const mount = row.mount as { animal?: unknown; affection?: unknown };
    if (
      typeof mount.animal === "string" &&
      mount.animal.trim().length > 0 &&
      mount.animal.trim().length <= 32 &&
      typeof mount.affection === "number" &&
      Number.isFinite(mount.affection)
    ) {
      growth.mount = {
        animal: mount.animal.trim(),
        affection: Math.min(5, Math.max(0, Math.round(mount.affection))),
      };
    }
  }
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
  stats: Record<string, StatValues> = {},
  classes: Record<string, string> = {},
): string {
  const header = ["キャラ", "兵種", "回", "レベル", "確定", ...STATS.map((stat) => stat.label)];
  const lines = [header.map((cell) => tableCell(cell, separator)).join(separator)];
  const names = [...order, ...Object.keys(records).filter((name) => !order.includes(name))];
  for (const name of names) {
    const rows = records[name] ?? [];
    const afterLevel = clampAfterLevel(bases[name] ?? DEFAULT_AFTER_LEVEL);
    rows.forEach((row, index) => {
      const cells = [
        name,
        classes[name] || "平民",
        String(index + 1),
        levelLabel(afterLevel, index),
        row.confirmed ? "1" : "0",
        ...STATS.map((stat) => {
          const before = statBefore(stats[name]?.[stat.id], rows, index, stat.id);
          if (before === null) return row[stat.id] ? "1" : "0";
          return row[stat.id] ? `${before}→${before + 1}` : String(before);
        }),
      ];
      lines.push(cells.map((cell) => tableCell(cell, separator)).join(separator));
    });
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export type ParsedGrowthTable = {
  records: Record<string, Growth[]>;
  bases: Record<string, number>;
  names: string[];
  stats: Record<string, StatValues>;
  classes: Record<string, string>;
};

function parseDelimited(text: string, separator: "," | "\t"): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  if (separator === "\t") {
    return src
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "")
      .map((line) => line.split("\t").map((cell) => cell.trim()));
  }
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i] ?? "";
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function truthyCell(value: string | undefined): boolean {
  const text = (value ?? "").trim().toLowerCase();
  return text === "1" || text === "true" || text === "○" || text === "◯" || text === "伸びた";
}

function readStatCell(raw: string): { kind: "arrow" | "number" | "flag"; grew: boolean; before: number | null } {
  const text = raw.trim();
  const arrow = text.match(/^(\d+)\s*(?:→|->|⇒)\s*(\d+)$/);
  if (arrow) return { kind: "arrow", grew: true, before: Number(arrow[1]) };
  if (/^\d+$/.test(text)) return { kind: "number", grew: false, before: Number(text) };
  return { kind: "flag", grew: truthyCell(text), before: null };
}

function levelAfter(label: string): number | null {
  const match = label.trim().match(/(\d+)\s*(?:→|->|⇒)\s*(\d+)/);
  if (!match) return null;
  return Number(match[2]);
}

/** Reads a table written by `growthTable`. Unknown characters are returned in `names`. */
export function parseGrowthTable(
  text: string,
  separator: "," | "\t",
): { ok: true; data: ParsedGrowthTable } | { ok: false; error: string } {
  const rows = parseDelimited(text, separator);
  const header = rows[0];
  if (!header) return { ok: false, error: "中身が空です" };
  const columns = new Map(header.map((name, index) => [name, index]));
  const nameAt = columns.get("キャラ");
  if (nameAt === undefined) return { ok: false, error: "キャラ列がありません" };
  const roundAt = columns.get("回");
  const classAt = columns.get("兵種");
  const levelAt = columns.get("レベル");
  const confirmedAt = columns.get("確定");
  const statAt = STATS.map((stat) => columns.get(stat.label));
  if (statAt.every((index) => index === undefined)) return { ok: false, error: "能力の列がありません" };

  const incoming = new Map<
    string,
    { index: number; growth: Growth; after: number | null; readings: ReturnType<typeof readStatCell>[] }[]
  >();
  const classNames = new Map<string, string>();
  const seenCount = new Map<string, number>();
  for (const cells of rows.slice(1)) {
    const name = cells[nameAt]?.trim() ?? "";
    if (!name) continue;
    if (classAt !== undefined) {
      const picked = cells[classAt]?.trim() ?? "";
      if (picked) classNames.set(name, picked);
    }
    const readings = STATS.map((stat, statIndex) => {
      const column = statAt[statIndex];
      return readStatCell(column === undefined ? "" : (cells[column] ?? ""));
    });
    const growth = emptyGrowth();
    if (confirmedAt !== undefined) growth.confirmed = truthyCell(cells[confirmedAt]);
    const round = roundAt === undefined ? Number.NaN : Number(cells[roundAt]);
    const index = Number.isFinite(round) && round >= 1 ? Math.round(round) - 1 : (seenCount.get(name) ?? 0);
    seenCount.set(name, index + 1);
    const after = levelAt === undefined ? null : levelAfter(cells[levelAt] ?? "");
    const used = incoming.get(name) ?? [];
    const previous = used.findIndex((row) => row.index === index);
    if (previous >= 0) used[previous] = { index, growth, after, readings };
    else used.push({ index, growth, after, readings });
    incoming.set(name, used);
  }
  if (incoming.size === 0) return { ok: false, error: "記録の行がありません" };

  const records: Record<string, Growth[]> = {};
  const bases: Record<string, number> = {};
  const stats: Record<string, StatValues> = {};
  const classes: Record<string, string> = {};
  const names: string[] = [];
  for (const [name, rowsForName] of incoming) {
    names.push(name);
    const sorted = rowsForName.slice().sort((a, b) => a.index - b.index);
    const valueMode = sorted.some((row) =>
      row.readings.some((cell) => cell.kind === "arrow" || (cell.kind === "number" && (cell.before ?? 0) > 1)),
    );
    for (const row of sorted) {
      STATS.forEach((stat, statIndex) => {
        const cell = row.readings[statIndex];
        row.growth[stat.id] = valueMode
          ? cell?.kind === "arrow"
          : cell?.kind === "number"
            ? cell.before === 1
            : Boolean(cell?.grew);
      });
    }
    const last = sorted[sorted.length - 1]?.index ?? -1;
    const levels = Array.from({ length: last + 1 }, () => emptyGrowth());
    for (const row of sorted) levels[row.index] = row.growth;
    records[name] = levels;
    const anchor = sorted.find((row) => row.after !== null);
    bases[name] = anchor ? clampAfterLevel((anchor.after ?? DEFAULT_AFTER_LEVEL) - anchor.index) : DEFAULT_AFTER_LEVEL;
    const sheet: StatValues = {};
    if (valueMode) {
      STATS.forEach((stat, statIndex) => {
        const found = sorted.find((row) => row.readings[statIndex]?.before !== null);
        const before = found?.readings[statIndex]?.before;
        if (!found || before === null || before === undefined) return;
        let gains = 0;
        for (const row of sorted) {
          if (row.index >= found.index) break;
          if (row.growth[stat.id]) gains += 1;
        }
        sheet[stat.id] = clampStatValue(before - gains);
      });
    }
    if (classNames.has(name)) classes[name] = classNames.get(name) ?? "平民";
    if (Object.keys(sheet).length > 0) stats[name] = sheet;
  }
  return { ok: true, data: { records, bases, names, stats, classes } };
}
