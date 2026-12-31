import { CLASSES } from "./classes.ts";
import { animalByName } from "./growth-animals.ts";
import {
  KAI_ROSTER,
  STATS,
  clampAfterLevel,
  clampStatValue,
  sanitizeGrowth,
  type Growth,
  type StatId,
  type Unit,
} from "./growth.ts";
import type { MountSelection } from "./growth-seed.ts";

export type ProtagonistId = "kai" | "dietrich" | "theodora" | "leda";

export const PROTAGONISTS: { id: ProtagonistId; name: string }[] = [
  { id: "kai", name: "カイ" },
  { id: "dietrich", name: "ディートリヒ" },
  { id: "theodora", name: "セオドラ" },
  { id: "leda", name: "レダ" },
];

export function protagonistName(id: ProtagonistId): string {
  return PROTAGONISTS.find((item) => item.id === id)?.name ?? id;
}

export type AppSettings = {
  showSeedValues?: boolean;
  showSeedOps?: boolean;
  includeDivine?: boolean;
  autoScrollSearch?: boolean;
};

/**
 * 主人公1人分の成長メモ。
 * settings は主人公分離前の旧形式の読み取り用で、現在は AppSave 側で全主人公共通に保持する。
 */
export type SaveState = {
  active: string;
  records: Record<string, Growth[]>;
  bases: Record<string, number>;
  extras: Unit[];
  order: string[];
  stats: Record<string, Partial<Record<StatId, number>>>;
  classes: Record<string, string>;
  mounts: Record<string, MountSelection>;
  part3?: boolean;
  notes?: Record<string, string>;
  priorities?: Record<string, StatId[]>;
  settings?: AppSettings;
};

/** 主人公ごとの成長メモと、現在選択中の主人公・共通設定。 */
export type AppSave = {
  protagonist: ProtagonistId;
  slots: Record<ProtagonistId, SaveState>;
  settings: AppSettings;
};

export const INITIAL_SAVE: SaveState = {
  active: KAI_ROSTER[0]?.name ?? "カイ",
  records: {},
  bases: {},
  extras: [],
  order: [],
  stats: {},
  classes: {},
  mounts: {},
};

export function sanitizeSettings(value: unknown): AppSettings {
  const parsed = (value && typeof value === "object" ? value : {}) as Partial<AppSettings>;
  return {
    showSeedValues: parsed.showSeedValues === true,
    showSeedOps: parsed.showSeedOps === true,
    includeDivine: parsed.includeDivine === true,
    autoScrollSearch: parsed.autoScrollSearch !== false,
  };
}

export function sanitizeSave(value: unknown): SaveState {
  const parsed = (value && typeof value === "object" ? value : {}) as Partial<SaveState>;
  const records: Record<string, Growth[]> = {};
  if (parsed.records && typeof parsed.records === "object") {
    for (const [name, rows] of Object.entries(parsed.records)) {
      if (!Array.isArray(rows)) continue;
      records[name] = rows.map(sanitizeGrowth).filter((row): row is Growth => row !== null);
    }
  }
  const bases: Record<string, number> = {};
  if (parsed.bases && typeof parsed.bases === "object") {
    for (const [name, value] of Object.entries(parsed.bases)) {
      if (typeof value === "number") bases[name] = clampAfterLevel(value);
    }
  }
  const extras = Array.isArray(parsed.extras)
    ? parsed.extras.filter(
        (unit): unit is Unit =>
          !!unit && typeof unit === "object" && typeof unit.name === "string" && Array.isArray(unit.readings),
      )
    : [];
  const order = Array.isArray(parsed.order) ? parsed.order.filter((name): name is string => typeof name === "string") : [];
  const stats: Record<string, Partial<Record<StatId, number>>> = {};
  if (parsed.stats && typeof parsed.stats === "object") {
    for (const [name, sheet] of Object.entries(parsed.stats)) {
      if (!sheet || typeof sheet !== "object") continue;
      const next: Partial<Record<StatId, number>> = {};
      for (const stat of STATS) {
        const value = (sheet as Record<string, unknown>)[stat.id];
        if (typeof value === "number" && Number.isFinite(value)) next[stat.id] = clampStatValue(value);
      }
      if (Object.keys(next).length > 0) stats[name] = next;
    }
  }
  const classes: Record<string, string> = {};
  if (parsed.classes && typeof parsed.classes === "object") {
    for (const [name, value] of Object.entries(parsed.classes)) {
      if (typeof value === "string" && CLASSES.some((item) => item.name === value)) classes[name] = value;
    }
  }
  const mounts: Record<string, MountSelection> = {};
  if (parsed.mounts && typeof parsed.mounts === "object") {
    for (const [name, value] of Object.entries(parsed.mounts)) {
      if (!value || typeof value !== "object") continue;
      const entry = value as { animal?: unknown; affection?: unknown };
      if (typeof entry.animal !== "string" || !animalByName(entry.animal)) continue;
      const affection =
        typeof entry.affection === "number" && Number.isFinite(entry.affection)
          ? Math.min(5, Math.max(0, Math.floor(entry.affection)))
          : 5;
      mounts[name] = { animal: entry.animal, affection };
    }
  }
  const notes: Record<string, string> = {};
  if (parsed.notes && typeof parsed.notes === "object") {
    for (const [name, value] of Object.entries(parsed.notes)) {
      if (typeof value === "string" && value.length > 0) notes[name] = value.slice(0, 2000);
    }
  }
  const priorities: Record<string, StatId[]> = {};
  if (parsed.priorities && typeof parsed.priorities === "object") {
    for (const [name, value] of Object.entries(parsed.priorities)) {
      if (!Array.isArray(value)) continue;
      const ids = value.filter(
        (id): id is StatId => typeof id === "string" && STATS.some((stat) => stat.id === id),
      );
      if (ids.length > 0) priorities[name] = [...new Set(ids)];
    }
  }
  return {
    active: typeof parsed.active === "string" ? parsed.active : INITIAL_SAVE.active,
    records,
    bases,
    extras,
    order,
    stats,
    classes,
    mounts,
    part3: parsed.part3 === true,
    notes,
    priorities,
    settings: sanitizeSettings(parsed.settings),
  };
}

/** 空の主人公スロット（設定は含まない）。 */
export function freshSave(): SaveState {
  return saveWithoutSettings(sanitizeSave(null));
}

/** スロット保存用に settings を外したコピーを返す。 */
export function saveWithoutSettings(save: SaveState): SaveState {
  const next = { ...save };
  delete next.settings;
  return next;
}

export const INITIAL_APP: AppSave = {
  protagonist: "kai",
  slots: {
    kai: freshSave(),
    dietrich: freshSave(),
    theodora: freshSave(),
    leda: freshSave(),
  },
  settings: { autoScrollSearch: true },
};

/** バックアップや保存データが主人公分離後の形式かどうか。 */
export function isAppSaveShape(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const slots = (value as { slots?: unknown }).slots;
  return !!slots && typeof slots === "object";
}

/**
 * 保存データ・バックアップを AppSave に正規化する。
 * 主人公分離前の旧形式（SaveState そのもの）はカイ編のデータとして扱う。
 */
export function sanitizeAppSave(value: unknown): AppSave {
  if (isAppSaveShape(value)) {
    const parsed = value as { protagonist?: unknown; slots: Partial<Record<ProtagonistId, unknown>>; settings?: unknown };
    const slots = {} as Record<ProtagonistId, SaveState>;
    let kaiSettings: AppSettings | undefined;
    for (const { id } of PROTAGONISTS) {
      const save = sanitizeSave(parsed.slots[id]);
      if (id === "kai") kaiSettings = save.settings;
      slots[id] = saveWithoutSettings(save);
    }
    const protagonist = PROTAGONISTS.some((item) => item.id === parsed.protagonist)
      ? (parsed.protagonist as ProtagonistId)
      : "kai";
    return {
      protagonist,
      slots,
      settings: sanitizeSettings(parsed.settings !== undefined ? parsed.settings : kaiSettings),
    };
  }
  const kai = sanitizeSave(value);
  return {
    protagonist: "kai",
    slots: {
      kai: saveWithoutSettings(kai),
      dietrich: freshSave(),
      theodora: freshSave(),
      leda: freshSave(),
    },
    settings: sanitizeSettings(kai.settings),
  };
}
