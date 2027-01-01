import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowUpDown, GripVertical, Mic, Pin, RotateCcw, Search, Settings } from "lucide-react";
import {
  CLASS_RANKS,
  classInfo,
  classesInRank,
  raiseInitialsForClass,
  type ClassRank,
} from "@/lib/classes";
import {
  INITIAL_APP,
  PROTAGONISTS,
  isAppSaveShape,
  protagonistName,
  sanitizeAppSave,
  sanitizeSave,
  sanitizeSettings,
  saveWithoutSettings,
  type AppSave,
  type ProtagonistId,
  type SaveState,
} from "@/lib/app-save";
import {
  DEFAULT_AFTER_LEVEL,
  KAI_ROSTER,
  STAT_INPUT_ROWS,
  STAT_LEAD,
  STAT_REAR,
  STATS,
  clampAfterLevel,
  clampStatValue,
  defaultRecordIndex,
  emptyGrowth,
  nthOpenRow,
  grownCount,
  growthRate,
  growthTable,
  levelEnds,
  levelLabel,
  matchesQuery,
  matchSpokenName,
  normalizeSpeech,
  orderUnits,
  parseGrowthTable,
  statBefore,
  statChangeLabel,
  applyConfirmed,
  unitsWithOpenSparseGrowth,
  unitsMissingStat,
  unitsWithNoOpenGrowth,
  visibleRecordIndexes,
  type Growth,
  type RecordFocus,
  type StatId,
} from "@/lib/growth";
import {
  advanceSeed,
  applyClassChange,
  applySeedAt,
  classRecommendations,
  effectiveGrowthRates,
  formatSeed,
  grownStatCount,
  nextRecordSeed,
  parseSeed,
  predictGrowth,
  priorityGrownCount,
  predictGrowthDetailed,
  prepareObservations,
  skippedRecord,
  applyMountChange,
  removeSeedAt,
  scanSeedCandidates,
  SEED_SEARCH_SPACE,
  SEED_STAT_ORDER,
  guaranteedStatCount,
  type SeedObservation,
  seedFromPrevious,
  skipSeedAt,
  stepSeed,
  type ClassRecommendation,
  type MountSelection,
} from "@/lib/growth-seed";
import { ANIMAL_TYPE_LABEL, CLASS_ANIMAL, animalByName, availableAnimalsOfType, type AnimalType } from "@/lib/growth-animals";
import { LICENSE_SECTIONS } from "@/lib/licenses";
import {
  createSeedScanWorker,
  serializePrepared,
  type SeedScanEvent,
  type SeedScanRequest,
} from "@/lib/seed-scan-worker";

/** 主人公分離前の保存キー。読み取り専用で、見つかればカイ編として引き継ぐ。 */
const STORAGE_KEY = "fe-kai-growth-v1";
/** 主人公分離後の保存キー。 */
const STORAGE_KEY_V2 = "fe-growth-v2";
const FOCUS_KEY = "fe-kai-growth-focus";
const PIN_KEY = "fe-kai-growth-pin";
const WAKE_KEY = "fe-kai-wake-seconds";

/**
 * 主人公ごとの背景テーマ。目が痛くならないよう、どれも暗めの色調にしている。
 * styles.css の --color-* を上書きして使う。
 */
const PROTAGONIST_THEMES: Record<ProtagonistId, { accent: string; vars: Record<string, string> }> = {
  kai: {
    accent: "#6ea8e8",
    vars: {
      "--color-bg": "#0c1420",
      "--color-surface": "#15202f",
      "--color-surface-2": "#1d2b3f",
      "--color-border": "#2b3f59",
    },
  },
  dietrich: {
    accent: "#a78bdb",
    vars: {
      "--color-bg": "#150f1f",
      "--color-surface": "#20172f",
      "--color-surface-2": "#2b1f40",
      "--color-border": "#3f2f5c",
    },
  },
  theodora: {
    accent: "#d8a94e",
    vars: {
      "--color-bg": "#1a1409",
      "--color-surface": "#28200f",
      "--color-surface-2": "#352a15",
      "--color-border": "#4f3f1f",
    },
  },
  leda: {
    accent: "#e07bbd",
    vars: {
      "--color-bg": "#1d0e18",
      "--color-surface": "#2b1624",
      "--color-surface-2": "#3a1e31",
      "--color-border": "#54304a",
    },
  },
};
/** リリースビルド時に build.sh が実際のバージョンへ置き換えるプレースホルダ。 */
const APP_VERSION = "__APP_VERSION__";

function readWakeSeconds(): number | null {
  try {
    const raw = localStorage.getItem(WAKE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 1) return null;
    return Math.min(999999, Math.round(parsed));
  } catch {
    return null;
  }
}

type UndoSnap = {
  label: string;
  app: AppSave;
  editing: number | null;
  draft: Growth;
};

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function loadAppSave(): AppSave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V2);
    if (raw) return sanitizeAppSave(JSON.parse(raw));
    const legacy = localStorage.getItem(STORAGE_KEY);
    if (legacy) return sanitizeAppSave(JSON.parse(legacy));
  } catch {
    // 壊れた保存データは初期状態から始める
  }
  return INITIAL_APP;
}

type SpeechRecLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function speechCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    webkitSpeechRecognition?: new () => SpeechRecLike;
    SpeechRecognition?: new () => SpeechRecLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function grewLabel(row: Growth): string {
  const names = STATS.filter((stat) => row[stat.id]).map((stat) => stat.label);
  return names.length ? names.join("・") : "成長なし";
}

function GrowthDots({ row, predicted }: { row: Growth; predicted?: Record<StatId, boolean> | null }) {
  const dot = (id: StatId) => {
    if (predicted?.[id]) return row[id] ? "bg-predict" : "border border-predict bg-transparent";
    return row[id] ? "bg-gold" : "border border-muted bg-transparent";
  };
  return (
    <>
      <span className="grid flex-1 grid-cols-5">
        {STAT_LEAD.map((stat) => (
          <span key={stat.id} className="flex justify-center" aria-hidden="true">
            <span className={"size-3 rounded-full " + dot(stat.id)} />
          </span>
        ))}
      </span>
      <span className="flex w-3 shrink-0 justify-center" aria-hidden="true">
        <span className="h-4 w-px bg-border" />
      </span>
      <span className="grid flex-1 grid-cols-4">
        {STAT_REAR.map((stat) => (
          <span key={stat.id} className="flex justify-center" aria-hidden="true">
            <span className={"size-3 rounded-full " + dot(stat.id)} />
          </span>
        ))}
      </span>
    </>
  );
}

function LevelAfterField({
  before,
  value,
  onCommit,
  large = false,
  confirmed = false,
}: {
  before: number;
  value: number;
  onCommit: (next: number) => void;
  large?: boolean;
  confirmed?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(value);
  return (
    <label
      className={
        large
          ? "inline-flex items-center gap-1 font-display text-3xl font-bold tabular-nums text-fg"
          : "flex w-24 shrink-0 items-center justify-center gap-1 whitespace-nowrap text-xs tabular-nums text-muted"
      }
    >
      {confirmed ? (
        <span className="shrink-0 font-bold text-confirm" aria-hidden="true">
          ✓
        </span>
      ) : null}
      <span className="shrink-0">{before}</span>
      <span className={"shrink-0 " + (large ? "text-muted" : "")} aria-hidden="true">
        →
      </span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label="レベルアップ後"
        value={shown}
        onFocus={(event) => {
          setText(String(value));
          event.target.select();
        }}
        onChange={(event) => {
          const next = event.target.value.replace(/\D/g, "").slice(0, 2);
          setText(next);
          const parsed = Number(next);
          if (next !== "" && parsed >= 1) onCommit(clampAfterLevel(parsed));
        }}
        onBlur={() => setText(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={
          large
            ? "h-12 w-16 rounded-xl border border-border bg-surface-2 text-center font-display text-3xl font-bold tabular-nums text-fg outline-none"
            : "h-11 w-10 rounded-lg border border-border bg-surface-2 text-center text-sm font-bold tabular-nums text-fg outline-none"
        }
      />
    </label>
  );
}

function afterOf(save: SaveState, name = save.active): number {
  return clampAfterLevel(save.bases[name] ?? DEFAULT_AFTER_LEVEL);
}

function formatEta(remainingMs: number): string {
  const seconds = Math.max(0, Math.round(remainingMs / 1000));
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}時間${Math.floor((seconds % 3600) / 60)}分`;
  if (seconds >= 60) return `${Math.floor(seconds / 60)}分${seconds % 60}秒`;
  return `${seconds}秒`;
}

let seedFoundAudio: AudioContext | null = null;

/** Seed探索で候補が見つかったときの通知音（2音の短いチャイム）。失敗しても探索は続ける。 */
function playSeedFoundSound() {
  try {
    seedFoundAudio ??= new AudioContext();
    const ctx = seedFoundAudio;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    [880, 1318].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      const start = now + i * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch {
    // 音が出ない環境では何もしない
  }
}

function isIosBrowser() {
  const ua = navigator.userAgent;
  const touchMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/.test(ua) || touchMac;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function ClassPicker({
  current,
  onPick,
  onClose,
}: {
  current: string;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const [rank, setRank] = useState<ClassRank | null>(null);
  const choices = rank ? classesInRank(rank) : [];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="兵種"
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-bg shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-bold text-fg">{rank ?? "階級"}</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            閉じる
          </button>
        </div>
        <p className="px-4 pt-1 text-xs text-muted">
          {rank
            ? "今のレベルで最低保証に足りない分だけ初期値を上げます。別の兵種にしても、上がった分は残ります。"
            : "まず階級を選んでください。新しいキャラの初期兵種は平民です。"}
        </p>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          {rank ? (
            <button
              type="button"
              onClick={() => setRank(null)}
              className="mb-2 h-11 w-full rounded-xl border border-border bg-surface text-sm font-medium text-fg"
            >
              階級に戻る
            </button>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            {(rank ? choices : CLASS_RANKS).map((item) => {
              const name = typeof item === "string" ? item : item.name;
              const selected = name === current;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => (rank ? onPick(name) : setRank(name as ClassRank))}
                  className={
                    "h-12 rounded-xl px-2 text-sm font-bold " +
                    (selected ? "bg-primary text-primary-fg" : "bg-surface-2 text-fg")
                  }
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function MountPicker({
  type,
  current,
  kaiRoute,
  part3,
  onPick,
  onClose,
}: {
  type: AnimalType;
  current: string | null;
  kaiRoute: boolean;
  part3: boolean;
  onPick: (name: string | null) => void;
  onClose: () => void;
}) {
  const choices = availableAnimalsOfType(type, { kaiRoute, part3 });
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="騎乗動物"
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-bg shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-bold text-fg">騎乗動物（{ANIMAL_TYPE_LABEL[type]}）</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            閉じる
          </button>
        </div>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={current === null}
              onClick={() => onPick(null)}
              className={
                "h-12 rounded-xl px-2 text-sm font-bold " +
                (current === null ? "bg-primary text-primary-fg" : "bg-surface-2 text-fg")
              }
            >
              なし
            </button>
            {choices.map((animal) => (
              <button
                key={animal.name}
                type="button"
                aria-pressed={animal.name === current}
                onClick={() => onPick(animal.name)}
                className={
                  "h-12 rounded-xl px-2 text-sm font-bold " +
                  (animal.name === current ? "bg-primary text-primary-fg" : "bg-surface-2 text-fg")
                }
              >
                {animal.name}
              </button>
            ))}
          </div>
          {choices.length === 0 ? (
            <p className="mt-3 text-sm text-muted">この編・部では選択できる{ANIMAL_TYPE_LABEL[type]}がいません。</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function LicenseDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ライセンス"
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-bg shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-bold text-fg">ライセンス</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            閉じる
          </button>
        </div>
        <div className="mt-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-6">
          {LICENSE_SECTIONS.map((section) => (
            <section key={section.title}>
              <h3 className="text-sm font-bold text-fg">{section.title}</h3>
              {section.note ? <p className="mt-1 text-xs text-muted">{section.note}</p> : null}
              <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-surface-2 px-3 py-3 font-mono text-[11px] leading-relaxed text-fg">
                {section.text}
              </pre>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsDialog({
  part3,
  showSeedValues,
  showSeedOps,
  includeDivine,
  autoScrollSearch,
  onTogglePart3,
  onToggleSetting,
  onShowLicenses,
  onClose,
}: {
  part3: boolean;
  showSeedValues: boolean;
  showSeedOps: boolean;
  includeDivine: boolean;
  autoScrollSearch: boolean;
  onTogglePart3: (checked: boolean) => void;
  onToggleSetting: (
    key: "showSeedValues" | "showSeedOps" | "includeDivine" | "autoScrollSearch",
    checked: boolean,
  ) => void;
  onShowLicenses: () => void;
  onClose: () => void;
}) {
  const rows: {
    label: string;
    description: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }[] = [
    {
      label: "第三部",
      description: "第三部では最低保証（K）が0になります",
      checked: part3,
      onChange: onTogglePart3,
    },
    {
      label: "Seed成長値を表示",
      description: "予測に成長値（抽選値と成長率）を併記します",
      checked: showSeedValues,
      onChange: (checked) => onToggleSetting("showSeedValues", checked),
    },
    {
      label: "Seed関連操作を表示",
      description: "「Seedを1つ飛ばす」「前シードから自動計算」「Seedを削除」のボタンを表示します",
      checked: showSeedOps,
      onChange: (checked) => onToggleSetting("showSeedOps", checked),
    },
    {
      label: "神将職を転職候補に含める",
      description: "レベルに関わらず、神将職も転職推奨の候補にします",
      checked: includeDivine,
      onChange: (checked) => onToggleSetting("includeDivine", checked),
    },
    {
      label: "名前検索時に一覧を自動スクロール",
      description: "キャラを選択すると、一覧でそのキャラが中央に来るようスクロールします",
      checked: autoScrollSearch,
      onChange: (checked) => onToggleSetting("autoScrollSearch", checked),
    },
  ];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="設定"
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-bg shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-bold text-fg">設定</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            閉じる
          </button>
        </div>
        <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-6">
          <button
            type="button"
            onClick={onShowLicenses}
            className="rounded-xl bg-surface-2 px-3 py-3 text-left text-sm font-bold text-fg"
          >
            ライセンスを表示
            <span className="block text-xs font-normal text-muted">
              このアプリと、移植元の FEFWRNGSolver のライセンス（MIT）です
            </span>
          </button>
          {rows.map((row) => (
            <label
              key={row.label}
              className="flex cursor-pointer items-center gap-3 rounded-xl bg-surface-2 px-3 py-3"
            >
              <input
                type="checkbox"
                checked={row.checked}
                onChange={(event) => row.onChange(event.target.checked)}
                className="size-5 shrink-0 accent-emerald-500"
              />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-fg">{row.label}</span>
                <span className="block text-xs text-muted">{row.description}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 推奨表示・優先設定で使う短縮表記（幸運は「幸」）。並びは STATS の順。 */
const SHORT_STATS = STATS.map((stat) => ({
  id: stat.id,
  label: stat.id === "lck" ? "幸" : stat.short,
}));

function RecommendationDialog({
  timing,
  items,
  currentClass,
  currentCount,
  priorityStats,
  currentPriorityCount,
  onPick,
  onClose,
}: {
  timing: "now" | "next";
  items: ClassRecommendation[];
  currentClass: string;
  currentCount: number;
  priorityStats: StatId[];
  currentPriorityCount: number;
  onPick: (item: ClassRecommendation) => void;
  onClose: () => void;
}) {
  const hasPriorities = priorityStats.length > 0;
  function statLine(grown: Record<StatId, boolean>) {
    return SHORT_STATS.filter((stat) => grown[stat.id]).map((stat, index) => (
      <span key={stat.id}>
        {index > 0 ? "・" : ""}
        <span className={priorityStats.includes(stat.id) ? "font-bold text-gold" : undefined}>{stat.label}</span>
      </span>
    ));
  }
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={timing === "now" ? "現在転職推奨" : "次回転職推奨"}
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-bg shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-bold text-fg">{timing === "now" ? "現在転職推奨" : "次回転職推奨"}</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            閉じる
          </button>
        </div>
        <p className="px-4 pt-1 text-xs text-muted">
          {timing === "now" ? "入力中のレベル" : "次のレベル"}では、今の兵種（{currentClass}・{currentCount}種アップ
          {hasPriorities ? `・優先${currentPriorityCount}` : ""}）より多く上がる
          {hasPriorities ? "、または優先能力がより多く上がる" : ""}兵種です。タップすると転職します。
        </p>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <div className="flex flex-col gap-2">
            {items.map((item) => {
              const multi = item.variants.length > 1;
              const counts = item.variants.map((variant) => variant.count);
              const minCount = Math.min(...counts);
              const maxCount = Math.max(...counts);
              const prioCounts = item.variants.map((variant) => variant.priorityCount);
              const minPrio = Math.min(...prioCounts);
              const maxPrio = Math.max(...prioCounts);
              return (
                <button
                  key={item.className}
                  type="button"
                  onClick={() => onPick(item)}
                  className="rounded-xl bg-surface-2 px-3 py-2 text-left"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-fg">
                      {item.className}
                      {item.mountSwitch ? "（乗り換え）" : ""}
                    </span>
                    <span className="text-sm font-bold text-predict">
                      {multi && minCount < maxCount ? `${minCount}〜${maxCount}種アップ` : `${item.count}種アップ`}
                      {hasPriorities
                        ? multi && minPrio < maxPrio
                          ? `(優先${minPrio}〜${maxPrio})`
                          : `(優先${item.priorityCount})`
                        : ""}
                    </span>
                  </span>
                  {multi ? (
                    item.variants.map((variant) => (
                      <span key={variant.mount?.animal ?? "none"} className="mt-0.5 block text-xs text-muted">
                        (
                        {variant.mount ? (
                          <span className={variant.count === item.maxCount ? "font-bold text-predict" : undefined}>
                            {variant.mount.animal}
                          </span>
                        ) : (
                          "無し"
                        )}
                        ) {statLine(variant.grown)}
                      </span>
                    ))
                  ) : (
                    <span className="mt-0.5 block text-xs text-muted">{statLine(item.grown)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function moveName(names: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= names.length || to >= names.length) return names;
  const next = names.slice();
  const [item] = next.splice(from, 1);
  if (!item) return names;
  next.splice(to, 0, item);
  return next;
}

function OrderPanel({
  names,
  active,
  onChange,
  onClose,
}: {
  names: string[];
  active: string;
  onChange: (names: string[]) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState(names);
  const itemsRef = useRef(names);
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ index: number; y: number; pointerId: number; height: number } | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  itemsRef.current = items;

  const onChangeRef = useRef(onChange);
  const onCloseRef = useRef(onClose);
  onChangeRef.current = onChange;
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onChangeRef.current(itemsRef.current);
      onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function commit() {
    onChange(itemsRef.current);
  }

  function close() {
    commit();
    onClose();
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>, index: number) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const row = event.currentTarget.closest("li");
    drag.current = {
      index,
      y: event.clientY,
      pointerId: event.pointerId,
      height: row?.getBoundingClientRect().height || 48,
    };
    setDragging(index);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const list = listRef.current;
    if (list) {
      const bounds = list.getBoundingClientRect();
      if (event.clientY < bounds.top + 36) list.scrollTop -= 16;
      else if (event.clientY > bounds.bottom - 36) list.scrollTop += 16;
    }
    const shift = Math.round((event.clientY - current.y) / current.height);
    if (shift === 0) return;
    const next = Math.min(itemsRef.current.length - 1, Math.max(0, current.index + shift));
    if (next === current.index) return;
    const reordered = moveName(itemsRef.current, current.index, next);
    itemsRef.current = reordered;
    setItems(reordered);
    current.index = next;
    current.y += shift * current.height;
    setDragging(next);
  }

  function finish(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag.current || event.pointerId !== drag.current.pointerId) return;
    drag.current = null;
    setDragging(null);
    commit();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="並び順"
        className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-t-2xl border border-border bg-bg shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-xl font-bold text-fg">並び順</h2>
          <button
            type="button"
            onClick={close}
            className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            閉じる
          </button>
        </div>
        <p className="px-4 pt-1 text-xs text-muted">左のつまみを上下にドラッグします。</p>
        <ul ref={listRef} className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          {items.map((name, index) => (
            <li key={name} className="flex items-center gap-2 border-b border-border py-1">
              <button
                type="button"
                aria-label={`${name}を移動`}
                className={
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl " +
                  (dragging === index ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted")
                }
                style={{ touchAction: "none" }}
                onPointerDown={(event) => onPointerDown(event, index)}
                onPointerMove={onPointerMove}
                onPointerUp={finish}
                onPointerCancel={finish}
              >
                <GripVertical className="size-5" aria-hidden="true" />
              </button>
              <span className={"min-w-0 truncate text-base " + (name === active ? "font-bold text-gold" : "text-fg")}>
                {name}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ExtractedNames({
  names,
  active,
  label,
  onPick,
}: {
  names: string[] | null;
  active: string;
  label: (name: string) => string;
  onPick: (name: string) => void;
}) {
  if (names === null) return null;
  if (names.length === 0) {
    return (
      <p className="mt-3 rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">
        該当するキャラクターはいません。
      </p>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {names.map((name) => {
        const on = name === active;
        return (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name)}
            aria-pressed={on}
            className={"h-11 rounded-full px-3 text-sm font-medium " + (on ? "bg-primary text-primary-fg" : "bg-surface-2 text-fg")}
          >
            {name}
            <span className={"ml-1 tabular-nums " + (on ? "text-primary-fg" : "text-muted")}>{label(name)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function GrowthMemo() {
  const [ready, setReady] = useState(false);
  const [appSave, setAppSave] = useState<AppSave>(INITIAL_APP);
  const protagonist = appSave.protagonist;
  const state = appSave.slots[protagonist];
  /** 選択中主人公のスロットだけを更新する（従来の setState と同じ使い方）。 */
  function setState(next: SaveState | ((current: SaveState) => SaveState)) {
    setAppSave((current) => {
      const slot = current.slots[current.protagonist];
      const resolved = typeof next === "function" ? (next as (value: SaveState) => SaveState)(slot) : next;
      if (resolved === slot) return current;
      return { ...current, slots: { ...current.slots, [current.protagonist]: resolved } };
    });
  }
  const [draft, setDraft] = useState<Growth>(emptyGrowth);
  const [editing, setEditing] = useState<number | null>(null);
  // 記録の先の予測プレビュー：新規記録の回から何レベル先を見ているか（0=通常）。
  // Seedが設定されているときだけ進められ、記録はできない。
  const [previewAhead, setPreviewAhead] = useState(0);
  useEffect(() => {
    if (editing !== null) setPreviewAhead(0);
  }, [editing]);
  const [query, setQuery] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [undo, setUndo] = useState<UndoSnap | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [namePinned, setNamePinned] = useState(false);
  const [openNth, setOpenNth] = useState(1);
  const [nthDraft, setNthDraft] = useState<string | null>(null);
  const [growthCap, setGrowthCap] = useState(2);
  const [capDraft, setCapDraft] = useState<string | null>(null);
  const [lowNames, setLowNames] = useState<string[] | null>(null);
  const [missStat, setMissStat] = useState<StatId>("hp");
  const [statNames, setStatNames] = useState<string[] | null>(null);
  const [closedNames, setClosedNames] = useState<string[] | null>(null);
  const [seedSearchFrom, setSeedSearchFrom] = useState<string | null>(null);
  const [seedSearchTo, setSeedSearchTo] = useState<string | null>(null);
  const [seedSearchNote, setSeedSearchNote] = useState("");
  const [seedSearchConfirm, setSeedSearchConfirm] = useState(false);
  const [seedSearching, setSeedSearching] = useState(false);
  const [seedSearchProgress, setSeedSearchProgress] = useState<{ scanned: number; elapsedMs: number; found: number } | null>(null);
  const [seedSearchStopAtFirst, setSeedSearchStopAtFirst] = useState(false);
  const [seedSearchCandidates, setSeedSearchCandidates] = useState<number[]>([]);
  const [seedSearchTarget, setSeedSearchTarget] = useState<{
    unit: string;
    fromLevel: number;
    toLevel: number;
    index: number;
  } | null>(null);
  const seedSearchCancelRef = useRef(false);
  const [sorting, setSorting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importNote, setImportNote] = useState("");
  const [pendingRestore, setPendingRestore] = useState<
    { kind: "full"; app: AppSave } | { kind: "legacy"; save: SaveState } | null
  >(null);
  const [statDraft, setStatDraft] = useState<Partial<Record<StatId, string>>>({});
  const [pickingClass, setPickingClass] = useState(false);
  const [seedPadOpen, setSeedPadOpen] = useState(false);
  const showSeedValues = appSave.settings.showSeedValues === true;
  const showSeedOps = appSave.settings.showSeedOps === true;
  const includeDivine = appSave.settings.includeDivine === true;
  const autoScrollSearch = appSave.settings.autoScrollSearch !== false;
  const [showSettings, setShowSettings] = useState(false);
  const [showLicenses, setShowLicenses] = useState(false);
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingScrollRef = useRef<string | null>(null);
  const [nextSeedCleared, setNextSeedCleared] = useState(false);
  useEffect(() => {
    setNextSeedCleared(false);
  }, [editing, state.active]);
  const [seedDraft, setSeedDraft] = useState("");
  const [pickingAnimal, setPickingAnimal] = useState(false);
  const [recList, setRecList] = useState<{ timing: "now" | "next"; items: ClassRecommendation[] } | null>(null);
  const [wakeSeconds, setWakeSeconds] = useState<number | null>(null);
  const [wakeDraft, setWakeDraft] = useState<string | null>(null);
  const [wakeSupported, setWakeSupported] = useState(true);
  const importTextRef = useRef<(kind: "csv" | "tsv" | "json", text: string | null) => void>(() => {});
  const csvInputRef = useRef<HTMLInputElement>(null);
  const tsvInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [focusMode, setFocusMode] = useState<RecordFocus>("open");
  const [foldConfirmed, setFoldConfirmed] = useState(true);
  const recRef = useRef<SpeechRecLike | null>(null);
  const recordsRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setAppSave(loadAppSave());
    setFocusMode(localStorage.getItem(FOCUS_KEY) === "latest" ? "latest" : "open");
    setNamePinned(localStorage.getItem(PIN_KEY) === "1");
    setWakeSeconds(readWakeSeconds());
    setWakeSupported("wakeLock" in navigator);
    setReady(true);
  }, []);

  useEffect(() => {
    const win = window as Window & { __feImport?: (kind: string, text: string | null) => void };
    win.__feImport = (kind, text) => importTextRef.current(kind === "tsv" ? "tsv" : kind === "json" ? "json" : "csv", text);
    return () => {
      delete win.__feImport;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(appSave));
  }, [appSave, ready]);

  useEffect(() => {
    document.body.style.background = PROTAGONIST_THEMES[protagonist].vars["--color-bg"];
  }, [protagonist]);

  useEffect(() => {
    setSeedPadOpen(false);
  }, [state.active, editing]);

  useEffect(() => {
    setSeedSearchFrom(null);
    setSeedSearchTo(null);
    setSeedSearchConfirm(false);
  }, [state.active]);

  useEffect(() => {
    if (!ready || wakeSeconds === null || !wakeSupported) return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    let sentinel: { release: () => Promise<void> } | null = null;
    let timer = 0;
    let stopped = false;

    async function acquire() {
      if (stopped || document.visibilityState !== "visible" || sentinel || !nav.wakeLock) return;
      try {
        sentinel = await nav.wakeLock.request("screen");
      } catch {
        sentinel = null;
      }
    }

    function arm() {
      window.clearTimeout(timer);
      void acquire();
      timer = window.setTimeout(() => {
        void sentinel?.release();
        sentinel = null;
      }, wakeSeconds! * 1000);
    }

    function onActivity() {
      if (document.visibilityState === "visible") arm();
    }

    function onVisibility() {
      if (document.visibilityState === "visible") arm();
      else {
        void sentinel?.release();
        sentinel = null;
      }
    }

    arm();
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release();
    };
  }, [ready, wakeSeconds, wakeSupported]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        /* already stopped */
      }
    };
  }, []);

  useEffect(() => {
    const standalone = isStandalone();
    setIosHint(isIosBrowser() && !standalone);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (
      import.meta.env.PROD &&
      location.protocol !== "file:" &&
      !(window as Window & { __FE_LOCAL__?: boolean }).__FE_LOCAL__ &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  const units = useMemo(() => orderUnits([...KAI_ROSTER, ...state.extras], state.order), [state.extras, state.order]);
  const levels = state.records[state.active] ?? [];
  const visible = units.filter((unit) => matchesQuery(unit, query));
  const voiceOptions = voiceNote.startsWith("候補:")
    ? voiceNote.replace("候補:", "").split("・").filter(Boolean)
    : [];
  const shown = voiceOptions.length ? visible.filter((unit) => voiceOptions.includes(unit.name)) : visible;

  function remember(label: string, next: SaveState, nextEditing: number | null = editing, nextDraft: Growth = draft) {
    setUndo({ label, app: appSave, editing, draft });
    setState(next);
    setEditing(nextEditing);
    setDraft(nextDraft);
  }

  function focusRecord(name: string, mode: RecordFocus, scroll: boolean) {
    const rows = state.records[name] ?? [];
    const index = defaultRecordIndex(rows, mode);
    const row = index === null ? null : rows[index];
    if (index !== null && !visibleRecordIndexes(rows, foldConfirmed).includes(index)) {
      setFoldConfirmed(false);
    }
    setState((current) => ({ ...current, active: name }));
    setEditing(index);
    setPreviewAhead(0);
    setDraft(row ? { ...row } : emptyGrowth());
    setStatDraft({});
    if (!scroll || index === null) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const picked = recordsRef.current?.querySelector('[data-selected="true"]');
        (picked ?? recordsRef.current)?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  function selectUnit(name: string) {
    focusRecord(name, focusMode, false);
    setQuery("");
    setVoiceNote("");
    if (autoScrollSearch) pendingScrollRef.current = name;
  }

  useEffect(() => {
    const name = pendingScrollRef.current;
    if (!name) return;
    pendingScrollRef.current = null;
    chipRefs.current.get(name)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [state.active, query]);

  function chooseFocus(mode: RecordFocus) {
    setFocusMode(mode);
    localStorage.setItem(FOCUS_KEY, mode);
    focusRecord(state.active, mode, true);
  }

  function toggleStat(id: StatId) {
    if (previewing) return;
    if (editing === null) {
      setDraft((current) => ({ ...current, [id]: !current[id] }));
      return;
    }
    setState((current) => {
      const rows = (current.records[current.active] ?? []).map((row) => ({ ...row }));
      const row = rows[editing];
      if (!row) return current;
      rows[editing] = { ...row, [id]: !row[id] };
      return { ...current, records: { ...current.records, [current.active]: rows } };
    });
  }

  function setAfterLevel(value: number) {
    const next = clampAfterLevel(value);
    setState((current) => ({
      ...current,
      bases: { ...current.bases, [current.active]: next },
    }));
  }

  function recordLevel() {
    if (previewing) return;
    const seed = draft.seed ?? (nextSeedCleared ? undefined : nextRecordSeed(levels) ?? undefined);
    const mountSnapshot = focusMount ? { animal: focusMount.animal, affection: focusMount.affection } : undefined;
    const rowToSave: Growth = { ...draft, className: activeClass.name, ...(seed ? { seed } : {}) };
    if (mountSnapshot) rowToSave.mount = mountSnapshot;
    else delete rowToSave.mount;
    const nextRows = [...levels, rowToSave];
    const marked = levelLabel(afterOf(state), nextRows.length - 1);
    setNextSeedCleared(false);
    remember(
      `${marked}を記録しました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      null,
      emptyGrowth(),
    );
  }

  function skipSelected() {
    if (editing === null || levels[editing]?.confirmed) return;
    const removed = editing + 1;
    const nextRows = skippedRecord(levels, editing);
    // 選択中のレベル位置に留まる。前詰めで同じ位置に来た記録を選択し、
    // 最後の記録を消した場合はそのレベルの新規入力欄になる。
    const nextRow = nextRows[editing];
    remember(
      `${removed}回目を消し、以降を前へ詰めました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      nextRow ? editing : null,
      nextRow ? { ...nextRow } : emptyGrowth(),
    );
  }

  function restoreUndo() {
    if (!undo) return;
    const pid = undo.app.protagonist;
    setAppSave({
      ...undo.app,
      slots: {
        ...undo.app.slots,
        [pid]: { ...undo.app.slots[pid], order: appSave.slots[pid].order },
      },
    });
    setEditing(undo.editing);
    setPreviewAhead(0);
    setDraft(undo.draft);
    setUndo(null);
  }

  function switchProtagonist(next: ProtagonistId) {
    if (next === protagonist) return;
    setAppSave((current) => ({ ...current, protagonist: next }));
    setUndo(null);
    setEditing(null);
    setPreviewAhead(0);
    setDraft(emptyGrowth());
    setStatDraft({});
    setQuery("");
    setPickingClass(false);
    setPickingAnimal(false);
    setRecList(null);
    setSeedPadOpen(false);
    setSeedSearchCandidates([]);
    setSeedSearchNote("");
    setConfirmClear(false);
    window.scrollTo({ top: 0 });
  }

  function addFromQuery() {
    const name = query.trim();
    if (!name) return;
    if (units.some((unit) => unit.name === name)) {
      selectUnit(name);
      return;
    }
    const extra = { name, readings: [normalizeSpeech(name)] };
    setUndo({ label: `${name}を追加しました`, app: appSave, editing, draft });
    setState((current) => ({
      ...current,
      active: name,
      extras: [...current.extras, extra],
    }));
    setEditing(null);
    setPreviewAhead(0);
    setDraft(emptyGrowth());
    setQuery("");
    setVoiceNote("");
  }

  function applyTranscript(text: string, isFinal: boolean) {
    setQuery(text);
    const hit = matchSpokenName(text, units);
    if (!isFinal) {
      setVoiceNote(hit.unique ? `聞き取り: ${hit.unique}` : text);
      return;
    }
    if (hit.unique) {
      selectUnit(hit.unique);
      setVoiceNote(`${hit.unique}に切り替えました`);
      return;
    }
    if (hit.options.length > 1) {
      setVoiceNote(`候補:${hit.options.join("・")}`);
      return;
    }
    setVoiceNote(text ? `「${text}」に一致する名前がありません` : "聞き取れませんでした");
  }

  function toggleMic() {
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        setListening(false);
      }
      return;
    }
    const Ctor = speechCtor();
    if (!Ctor) {
      setVoiceNote("このブラウザは音声入力に対応していません");
      return;
    }
    if (!navigator.onLine) {
      setVoiceNote("オフライン中は音声切替が使えません。名前を入力してください");
      return;
    }
    const rec = new Ctor();
    rec.lang = "ja-JP";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (event) => {
      let text = "";
      let isFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i];
        if (!piece) continue;
        text += piece[0].transcript;
        if (piece.isFinal) isFinal = true;
      }
      applyTranscript(text, isFinal);
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceNote("マイクが許可されていません。名前を入力してください");
      } else if (event.error === "no-speech") {
        setVoiceNote("声が聞こえませんでした");
      } else if (event.error !== "aborted") {
        setVoiceNote("音声認識を開始できませんでした");
      }
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setVoiceNote("聞いています…");
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote("音声認識を開始できませんでした");
    }
  }

  function toggleConfirmed() {
    if (previewing) return;
    const on = !activeRow.confirmed;
    if (editing === null) {
      if (!on) {
        setDraft((current) => ({ ...current, confirmed: false }));
        return;
      }
      const seed = draft.seed ?? (nextSeedCleared ? undefined : nextRecordSeed(levels) ?? undefined);
      const mountSnapshot = focusMount ? { animal: focusMount.animal, affection: focusMount.affection } : undefined;
      const saved: Growth = {
        ...draft,
        confirmed: true,
        className: activeClass.name,
        ...(seed ? { seed } : {}),
      };
      if (mountSnapshot) saved.mount = mountSnapshot;
      else delete saved.mount;
      const nextRows = applyConfirmed([...levels, saved], levels.length, true);
      const marked = levelLabel(afterOf(state), nextRows.length - 1);
      remember(
        `${marked}を記録して確定しました`,
        { ...state, records: { ...state.records, [state.active]: nextRows } },
        null,
        emptyGrowth(),
      );
      return;
    }
    remember(
      on ? `${editing + 1}回目まで確定しました` : `${editing + 1}回目以降の確定を外しました`,
      { ...state, records: { ...state.records, [state.active]: applyConfirmed(levels, editing, on) } },
      editing,
      draft,
    );
  }

  function toggleNamePin() {
    setNamePinned((on) => {
      const next = !on;
      localStorage.setItem(PIN_KEY, next ? "1" : "0");
      return next;
    });
  }

  function boundedCount(raw: string, fallback: number, max: number) {
    const parsed = Number(raw.replace(/\D/g, ""));
    if (raw === "" || !Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(1, Math.round(parsed)));
  }

  function extractLowGrowth() {
    const nth = boundedCount(nthDraft ?? String(openNth), openNth, 99);
    const cap = boundedCount(capDraft ?? String(growthCap), growthCap, 9);
    setOpenNth(nth);
    setGrowthCap(cap);
    setNthDraft(null);
    setCapDraft(null);
    setLowNames(unitsWithOpenSparseGrowth(units.map((unit) => unit.name), state.records, nth, cap));
  }

  function openExtracted(name: string) {
    setQuery("");
    setVoiceNote("");
    focusRecord(name, focusMode, true);
  }

  function extractMissingStat() {
    setStatNames(unitsMissingStat(units.map((unit) => unit.name), state.records, missStat));
  }

  function extractNoOpen() {
    setClosedNames(unitsWithNoOpenGrowth(units.map((unit) => unit.name), state.records));
  }

  function saveTable(kind: "csv" | "tsv") {
    const separator = kind === "csv" ? "," : "\t";
    const text = growthTable(
      state.records,
      units.map((unit) => unit.name),
      separator,
      state.bases,
      state.stats,
      state.classes,
    );
    const filename = kind === "csv" ? "成長記録.csv" : "成長記録.tsv";
    const bridge = (
      window as Window & { AndroidGrowth?: { saveText: (name: string, body: string) => void } }
    ).AndroidGrowth;
    if (bridge) {
      bridge.saveText(filename, text);
      return;
    }
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function clearAllRecords() {
    remember(
      `${protagonistName(protagonist)}編の全員の成長記録を消しました`,
      { ...state, records: {}, bases: {}, stats: {} },
      null,
      emptyGrowth(),
    );
    setPreviewAhead(0);
    setConfirmClear(false);
    setLowNames(null);
    setStatNames(null);
    setClosedNames(null);
    setImportNote("");
  }

  function exportBackup() {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    const filename = `fe-growth-memo-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`;
    const body = JSON.stringify(
      { app: "fe-growth-memo", kind: "backup", version: 2, exportedAt: now.toISOString(), state: appSave },
      null,
      2,
    );
    const bridge = (
      window as Window & { AndroidGrowth?: { saveText: (name: string, body: string) => void } }
    ).AndroidGrowth;
    if (bridge) {
      bridge.saveText(filename, body);
      return;
    }
    const blob = new Blob([body], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function applyImportedBackup(text: string) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setImportNote("バックアップファイルの形式が正しくありません");
      return;
    }
    if (!parsed || typeof parsed !== "object") {
      setImportNote("バックアップファイルの形式が正しくありません");
      return;
    }
    const envelope = parsed as { app?: unknown; state?: unknown };
    if (envelope.app !== undefined && envelope.app !== "fe-growth-memo") {
      setImportNote("このアプリのバックアップではありません");
      return;
    }
    const rawState = envelope.state !== undefined ? envelope.state : parsed;
    if (isAppSaveShape(rawState)) {
      setPendingRestore({ kind: "full", app: sanitizeAppSave(rawState) });
      setImportNote("バックアップを読み取りました。「復元する」を押すと、全主人公のデータが入れ替わります");
    } else {
      // 主人公分離前のバックアップはカイ編のデータとして復元する
      setPendingRestore({ kind: "legacy", save: sanitizeSave(rawState) });
      setImportNote(
        "旧形式のバックアップを読み取りました。「復元する」を押すと、カイ編のデータとして復元します（他の主人公のデータはそのままです）",
      );
    }
  }

  function doRestore() {
    if (!pendingRestore) return;
    setUndo({ label: "バックアップから復元しました", app: appSave, editing, draft });
    if (pendingRestore.kind === "full") {
      setAppSave(pendingRestore.app);
    } else {
      const legacy = pendingRestore.save;
      setAppSave((current) => ({
        protagonist: "kai",
        slots: { ...current.slots, kai: saveWithoutSettings(legacy) },
        settings: sanitizeSettings(legacy.settings),
      }));
    }
    setPendingRestore(null);
    setEditing(null);
    setPreviewAhead(0);
    setDraft(emptyGrowth());
    setLowNames(null);
    setStatNames(null);
    setClosedNames(null);
    setConfirmClear(false);
    setImportNote("バックアップから復元しました（「元に戻す」で取り消せます）");
  }

  function applyImportedText(kind: "csv" | "tsv" | "json", text: string | null) {
    if (text == null) {
      setImportNote("ファイルを読み取れませんでした");
      return;
    }
    if (kind === "json") {
      applyImportedBackup(text);
      return;
    }
    const parsed = parseGrowthTable(text, kind === "csv" ? "," : "\t");
      if (!parsed.ok) {
        setImportNote(parsed.error);
        return;
      }
      const known = new Set(units.map((unit) => unit.name));
      const extras = [...state.extras];
      for (const name of parsed.data.names) {
        if (known.has(name)) continue;
        extras.push({ name, readings: [normalizeSpeech(name)] });
        known.add(name);
      }
      const count = Object.values(parsed.data.records).reduce((sum, rows) => sum + rows.length, 0);
      remember(
        `${parsed.data.names.length}人・${count}件を読み込みました`,
        {
          ...state,
          records: parsed.data.records,
          bases: parsed.data.bases,
          stats: parsed.data.stats,
          classes: { ...state.classes, ...parsed.data.classes },
          extras,
        },
        null,
        emptyGrowth(),
      );
      setLowNames(null);
      setStatNames(null);
      setClosedNames(null);
      setConfirmClear(false);
      setImportNote(`${parsed.data.names.length}人・${count}件を読み込みました`);
  }
  importTextRef.current = applyImportedText;

  function importTable(kind: "csv" | "tsv" | "json", file: File) {
    void file.text().then((text) => applyImportedText(kind, text));
  }

  function requestImport(kind: "csv" | "tsv" | "json") {
    const bridge = (window as Window & { AndroidGrowth?: { openText?: (kind: string) => void } }).AndroidGrowth;
    if (bridge?.openText) {
      bridge.openText(kind);
      return;
    }
    (kind === "csv" ? csvInputRef : kind === "tsv" ? tsvInputRef : jsonInputRef).current?.click();
  }

  const previewing = editing === null && previewAhead > 0;
  const activeRow = previewing ? emptyGrowth() : editing === null ? draft : (levels[editing] ?? draft);
  const nextIndex = levels.length + 1;
  const afterLevel = afterOf(state);
  const focusIndex = editing === null ? levels.length + previewAhead : editing;
  const focusLevel = levelEnds(afterLevel, focusIndex);
  const draftingFirst = levels.length === 0;
  const activeClass = classInfo(state.classes[state.active]);
  const autoSeed = editing === null && !nextSeedCleared ? nextRecordSeed(levels) : null;
  const draftSeed = draft.seed ?? autoSeed ?? undefined;
  const draftSeedValue = parseSeed(draftSeed);
  const focusSeed =
    editing === null
      ? draftSeedValue === null
        ? undefined
        : formatSeed(advanceSeed(draftSeedValue, previewAhead))
      : levels[editing]?.seed;
  const focusSeedIsAuto = editing === null && !previewing && !draft.seed && !!autoSeed;
  const activeMount = state.mounts[state.active] ?? null;
  const classAnimal = CLASS_ANIMAL[activeClass.name] ?? null;
  const mountFor = (className: string): MountSelection | null => {
    const info = CLASS_ANIMAL[className];
    if (!info || !activeMount) return null;
    const animal = animalByName(activeMount.animal);
    return animal && animal.type === info.type ? activeMount : null;
  };
  const activeClassMount = mountFor(activeClass.name);
  // 入力中の回の兵種：編集中はその回に記録した兵種（未設定・既存データは平民）、新規は今の兵種。
  const focusClassName = editing === null ? activeClass.name : (levels[editing]?.className ?? "平民");
  const focusMount = mountFor(focusClassName);
  // その回の動物：記録に保存された動物を優先し、無ければキャラの現在の動物を使う。
  const mountOfRow = (row: Growth): MountSelection | null => {
    if (row.mount && animalByName(row.mount.animal)) return row.mount;
    return mountFor(row.className ?? "平民");
  };
  const focusRow = editing === null ? undefined : levels[editing];
  const focusOptions = { mount: focusRow ? mountOfRow(focusRow) : focusMount, level: focusLevel.after };
  // 動物欄の表示対象：編集中はその回の兵種と、その回に保存された動物を基準にする。
  const focusClassAnimal = CLASS_ANIMAL[focusClassName] ?? null;
  const mountBlockAnimal = editing === null ? classAnimal : focusClassAnimal;
  const displayMount = editing === null ? activeClassMount : focusRow ? mountOfRow(focusRow) : null;
  const predictedDetail = predictGrowthDetailed(focusSeed, state.active, focusClassName, {
    ...focusOptions,
    part3: state.part3 === true,
  });
  const predicted = predictedDetail ? predictedDetail.grown : null;
  const predictedRolls = predictedDetail ? predictedDetail.rolls : null;
  const focusRates = effectiveGrowthRates(state.active, focusClassName, focusOptions);
  const focusSeedValue = parseSeed(focusSeed);
  const prevSeedForFocus = editing === null ? null : seedFromPrevious(levels, editing);
  const nextSeedText = focusSeedValue === null ? undefined : formatSeed(stepSeed(focusSeedValue));
  const activePriorities = state.priorities?.[state.active] ?? [];
  const animalOptions = { kaiRoute: protagonist === "kai", part3: state.part3 === true };
  const currentRecs = classRecommendations(focusSeed, state.active, activeClass.name, focusLevel.after, activeClassMount, activePriorities, includeDivine, animalOptions);
  const nextRecs = classRecommendations(nextSeedText, state.active, activeClass.name, focusLevel.after + 1, activeClassMount, activePriorities, includeDivine, animalOptions);
  const currentCount = grownStatCount(predicted);
  const currentPriorityCount = priorityGrownCount(predicted, activePriorities);
  const nextPrediction = predictGrowth(nextSeedText, state.active, activeClass.name, {
    mount: activeClassMount,
    level: focusLevel.after + 1,
    part3: state.part3 === true,
  });
  const nextCount = grownStatCount(nextPrediction);
  const nextPriorityCount = priorityGrownCount(nextPrediction, activePriorities);
  // プレビュー中は、新規記録の回からその回の直前までの予測成長を能力値表示に足す。
  const previewGrown: Partial<Record<StatId, number>> = {};
  if (previewing && draftSeedValue !== null) {
    for (let step = 0; step < previewAhead; step += 1) {
      const grown = predictGrowth(formatSeed(advanceSeed(draftSeedValue, step)), state.active, focusClassName, {
        mount: focusMount,
        level: afterLevel + levels.length + step,
        part3: state.part3 === true,
      });
      if (!grown) continue;
      for (const id of SEED_STAT_ORDER) {
        if (grown[id]) previewGrown[id] = (previewGrown[id] ?? 0) + 1;
      }
    }
  }

  function updateSetting(
    key: "showSeedValues" | "showSeedOps" | "includeDivine" | "autoScrollSearch",
    value: boolean,
  ) {
    setAppSave((current) => ({ ...current, settings: { ...current.settings, [key]: value } }));
  }

  function togglePriority(id: StatId) {
    setState((current) => {
      const list = current.priorities?.[current.active] ?? [];
      const next = list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
      const priorities = { ...(current.priorities ?? {}) };
      if (next.length > 0) priorities[current.active] = next;
      else delete priorities[current.active];
      return { ...current, priorities };
    });
  }

  function setMount(next: MountSelection | null) {
    const mounts = { ...state.mounts };
    if (next) mounts[state.active] = next;
    else delete mounts[state.active];
    let records = state.records;
    let nextDraft = draft;
    if (editing !== null) {
      // 編集中は、その回に保存される動物も一緒に更新する（記録兵種に合う動物だけ）。
      // 未確定の回では、その回以降の未確定の回にも同じ変更を反映する。
      const rows = applyMountChange(state.records[state.active] ?? [], editing, next);
      records = { ...state.records, [state.active]: rows };
      const updatedRow = rows[editing];
      if (updatedRow) nextDraft = { ...updatedRow };
    }
    remember(next ? "騎乗動物を変更しました" : "騎乗動物を外しました", { ...state, mounts, records }, editing, nextDraft);
    setPickingAnimal(false);
  }

  function openSeedPad() {
    if (previewing) return;
    setSeedDraft(focusSeed ?? "");
    setSeedPadOpen(true);
  }

  function commitSeed() {
    if (seedDraft.length !== 8) return;
    if (editing === null) {
      setDraft((current) => ({ ...current, seed: seedDraft }));
      setSeedPadOpen(false);
      return;
    }
    const nextRows = applySeedAt(levels, editing, seedDraft);
    remember(
      `${editing + 1}回目のSeedを変更し、以降を再計算しました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      editing,
      nextRows[editing] ?? draft,
    );
    setSeedPadOpen(false);
  }

  function fillSeedFromPrevious() {
    if (editing === null) {
      if (!autoSeed) return;
      setDraft((current) => ({ ...current, seed: autoSeed }));
      return;
    }
    if (!prevSeedForFocus) return;
    const nextRows = applySeedAt(levels, editing, prevSeedForFocus);
    remember(
      `${editing + 1}回目のSeedを前シードから自動計算しました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      editing,
      nextRows[editing] ?? draft,
    );
  }

  function deleteSeed() {
    if (editing === null) {
      if (!draft.seed && !autoSeed) return;
      setDraft((current) => {
        const next = { ...current };
        delete next.seed;
        return next;
      });
      setNextSeedCleared(true);
      return;
    }
    if (!levels[editing]?.seed) return;
    const nextRows = removeSeedAt(levels, editing);
    // 最新記録のSeedを消したら、その先（次の新規記録）のSeed情報も消す
    if (editing === levels.length - 1) {
      setDraft((current) => {
        const next = { ...current };
        delete next.seed;
        return next;
      });
      setNextSeedCleared(true);
    }
    remember(
      `${editing + 1}回目のSeedを削除しました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      editing,
      nextRows[editing] ?? draft,
    );
  }

  const firstOpenIndex = levels.findIndex((row) => !row.confirmed);
  const lastOpenIndex = levels.reduce((acc, row, i) => (!row.confirmed ? i : acc), -1);
  const seedSearchDefaultFrom = firstOpenIndex >= 0 ? afterLevel + firstOpenIndex - 1 : afterLevel - 1;
  const seedSearchDefaultTo = lastOpenIndex >= 0 ? afterLevel + lastOpenIndex : afterLevel + levels.length - 1;

  function startSeedSearch(confirmed: boolean) {
    if (seedSearching) return;
    const fromLevel = Number(seedSearchFrom ?? String(seedSearchDefaultFrom));
    const toLevel = Number(seedSearchTo ?? String(seedSearchDefaultTo));
    const iStart = fromLevel - afterLevel + 1;
    const iEnd = toLevel - afterLevel;
    if (
      !Number.isInteger(fromLevel) ||
      !Number.isInteger(toLevel) ||
      levels.length === 0 ||
      iStart < 0 ||
      iEnd > levels.length - 1 ||
      iEnd < iStart
    ) {
      setSeedSearchNote("探索範囲が記録の範囲外です。記録のあるレベルの範囲で指定してください。");
      return;
    }
    if (toLevel - fromLevel <= 3 && !confirmed) {
      setSeedSearchConfirm(true);
      return;
    }
    setSeedSearchConfirm(false);
    const target = guaranteedStatCount(state.active, state.part3 === true);
    const observations: SeedObservation[] = [];
    for (let j = iStart; j <= iEnd; j++) {
      const row = levels[j];
      if (!row) return;
      const rates = effectiveGrowthRates(state.active, row.className ?? "平民", {
        mount: mountOfRow(row),
        level: levelEnds(afterLevel, j).after,
      });
      if (!rates || target === null) {
        setSeedSearchNote("このキャラの予測データがないため、Seedを探索できません。");
        return;
      }
      let grownMask = 0;
      SEED_STAT_ORDER.forEach((id, i) => {
        if (row[id]) grownMask |= 1 << i;
      });
      observations.push({
        ratesInOrder: SEED_STAT_ORDER.map((id) => rates[id]),
        target,
        grownMask,
      });
    }
    void runSeedScan(prepareObservations(observations), {
      unit: state.active,
      fromLevel,
      toLevel,
      index: iStart,
    });
  }

  async function runSeedScan(
    prepared: ReturnType<typeof prepareObservations>,
    target: { unit: string; fromLevel: number; toLevel: number; index: number },
  ) {
    setSeedSearching(true);
    setSeedSearchNote("");
    setSeedSearchCandidates([]);
    setSeedSearchTarget(target);
    seedSearchCancelRef.current = false;
    const found: number[] = [];
    const startedAt = performance.now();
    let stopReason = await runSeedScanParallel(prepared, found, startedAt);
    if (stopReason === "unavailable") {
      // ワーカーが使えない環境では、従来どおりメインスレッドで探索する
      found.length = 0;
      setSeedSearchCandidates([]);
      stopReason = await runSeedScanMainThread(prepared, found, startedAt);
    }
    if (stopReason === "cancelled") {
      setSeedSearching(false);
      setSeedSearchProgress(null);
      setSeedSearchNote("探索を中断しました。");
      return;
    }
    setSeedSearching(false);
    setSeedSearchProgress(null);
    if (found.length === 0) {
      setSeedSearchNote(
        "Seedが見つかりませんでした。範囲や記録内容を確認してください（蓄積成長や、能力上限に達したレベルが含まれると特定できません）。",
      );
      return;
    }
    if (stopReason === "tooMany") {
      setSeedSearchNote("候補が多すぎます。より多くの記録を行ってください。");
      return;
    }
    if (stopReason === "first") {
      setSeedSearchNote("候補が見つかりました。下の候補からSeedを設定できます。");
      return;
    }
    setSeedSearchNote(`探索が完了しました（候補 ${found.length} 件）。下の候補からSeedを設定できます。`);
  }

  /** 従来のメインスレッド探索（ワーカーが使えない環境向け）。 */
  async function runSeedScanMainThread(
    prepared: ReturnType<typeof prepareObservations>,
    found: number[],
    startedAt: number,
  ): Promise<"done" | "first" | "tooMany" | "cancelled"> {
    let pos = 0;
    const CHUNK = 1 << 20;
    while (pos < SEED_SEARCH_SPACE) {
      if (seedSearchCancelRef.current) return "cancelled";
      const end = Math.min(SEED_SEARCH_SPACE, pos + CHUNK);
      const beforeFound = found.length;
      found.push(...scanSeedCandidates(prepared, pos, end, 10 - found.length));
      pos = end;
      if (found.length > beforeFound) playSeedFoundSound();
      setSeedSearchCandidates([...found]);
      setSeedSearchProgress({ scanned: pos, elapsedMs: performance.now() - startedAt, found: found.length });
      if (found.length >= 10) return "tooMany";
      if (seedSearchStopAtFirst && found.length >= 1) return "first";
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return "done";
  }

  /** ワーカーで範囲を分割して並行探索する。ワーカーが使えなければ "unavailable"。 */
  function runSeedScanParallel(
    prepared: ReturnType<typeof prepareObservations>,
    found: number[],
    startedAt: number,
  ): Promise<"done" | "first" | "tooMany" | "cancelled" | "unavailable"> {
    return new Promise((resolve) => {
      const workerCount = Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2));
      const workers: Worker[] = [];
      const scannedByWorker = new Array<number>(workerCount).fill(0);
      const doneByWorker = new Array<boolean>(workerCount).fill(false);
      let settled = false;
      const finish = (reason: "done" | "first" | "tooMany" | "cancelled" | "unavailable") => {
        if (settled) return;
        settled = true;
        window.clearInterval(cancelTimer);
        for (const worker of workers) worker.terminate();
        resolve(reason);
      };
      const cancelTimer = window.setInterval(() => {
        if (seedSearchCancelRef.current) finish("cancelled");
      }, 250);
      const obs = serializePrepared(prepared);
      const slice = Math.ceil(SEED_SEARCH_SPACE / workerCount);
      for (let i = 0; i < workerCount; i++) {
        const worker = createSeedScanWorker();
        if (!worker) {
          finish("unavailable");
          return;
        }
        workers.push(worker);
        const index = i;
        worker.onmessage = (event: MessageEvent<SeedScanEvent>) => {
          const message = event.data;
          if (!message) return;
          if (message.type === "candidate") {
            found.push(message.seed);
            found.sort((a, b) => a - b);
            playSeedFoundSound();
            setSeedSearchCandidates([...found]);
            if (found.length >= 10) finish("tooMany");
            else if (seedSearchStopAtFirst && found.length >= 1) finish("first");
            return;
          }
          scannedByWorker[index] = message.scanned;
          if (message.type === "done") doneByWorker[index] = true;
          const scanned = scannedByWorker.reduce((sum, value) => sum + value, 0);
          setSeedSearchProgress({ scanned, elapsedMs: performance.now() - startedAt, found: found.length });
          if (doneByWorker.every(Boolean)) finish("done");
        };
        worker.onerror = () => finish("unavailable");
        const request: SeedScanRequest = {
          type: "scan",
          obs,
          start: index * slice,
          end: Math.min(SEED_SEARCH_SPACE, (index + 1) * slice),
        };
        worker.postMessage(request);
      }
    });
  }

  function applySeedCandidate(candidate: number) {
    const target = seedSearchTarget;
    if (!target) return;
    const rows = state.records[target.unit] ?? [];
    const nextRows = applySeedAt(rows, target.index, formatSeed(candidate));
    if (nextRows === rows) {
      setSeedSearchNote("適用先の記録が見つかりませんでした。記録が削除された可能性があります。");
      return;
    }
    remember(
      "Seed候補を対象の回以降へ反映しました",
      { ...state, records: { ...state.records, [target.unit]: nextRows } },
      editing,
      draft,
    );
    setSeedSearchNote(`${formatSeed(candidate)} を ${target.unit} の対象の回以降へ反映しました。`);
  }

  function skipSeed() {
    if (editing === null) {
      if (focusSeedValue === null) return;
      setDraft((current) => ({ ...current, seed: formatSeed(stepSeed(focusSeedValue)) }));
      return;
    }
    if (!levels[editing]?.seed) return;
    const nextRows = skipSeedAt(levels, editing);
    remember(
      `${editing + 1}回目のSeedを1つ飛ばしました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      editing,
      nextRows[editing] ?? draft,
    );
  }

  function goLevel(delta: number) {
    // 新規記録の回より先は、Seedがあるときだけ予測プレビューとして進める（記録は不可）。
    if (editing === null && (previewAhead > 0 || delta > 0)) {
      if (delta > 0 && draftSeedValue === null) return;
      setPreviewAhead((current) => Math.max(0, current + delta));
      return;
    }
    const target = focusIndex + delta;
    if (target < 0 || target > levels.length) return;
    if (target === levels.length) {
      setEditing(null);
      setDraft(emptyGrowth());
      return;
    }
    const row = levels[target];
    if (!row) return;
    setEditing(target);
    setDraft({ ...row });
  }

  function shownStat(id: StatId): number | null {
    const personal = statBefore(state.stats[state.active]?.[id], levels, focusIndex, id);
    if (personal === null) return null;
    return personal + (previewGrown[id] ?? 0) + activeClass.bonus[id];
  }

  function changeClass(name: string) {
    const info = classInfo(name);
    const rows = state.records[state.active] ?? [];
    const through = editing === null ? rows.length - 1 : editing;
    const sheet = raiseInitialsForClass(state.stats[state.active], rows, info, through);
    // 編集中は記録兵種も変更する。未確定の回ならその回以降すべて、確定済みの回ならその回だけ。
    // 騎乗動物も、編集中の回の動物にそろえる（新しい兵種で乗れない場合は外れる）。
    const editedRow = editing === null ? undefined : rows[editing];
    const nextRows =
      editing === null
        ? rows
        : applyClassChange(rows, editing, info.name, editedRow ? mountOfRow(editedRow) : null);
    remember(
      `${info.name}に変更しました`,
      {
        ...state,
        classes: { ...state.classes, [state.active]: info.name },
        stats: { ...state.stats, [state.active]: sheet },
        ...(editing === null ? {} : { records: { ...state.records, [state.active]: nextRows } }),
      },
      editing,
      editing === null ? draft : { ...(nextRows[editing] ?? draft) },
    );
    setPickingClass(false);
  }

  function statButton(id: StatId) {
    const stat = STATS.find((item) => item.id === id);
    if (!stat) return null;
    const on = activeRow[stat.id];
    const expected = predicted?.[stat.id] === true;
    const roll = showSeedValues ? (predictedRolls?.[stat.id] ?? null) : null;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        disabled={previewing}
        onClick={() => toggleStat(stat.id)}
        className={
          "flex min-h-16 flex-col items-center justify-center rounded-xl border px-1 text-sm font-medium " +
          (on
            ? "border-gold bg-gold text-gold-fg"
            : expected
              ? "border-predict bg-surface-2 text-muted"
              : "border-border bg-surface-2 text-muted")
        }
      >
        <span className={"text-center text-sm font-bold leading-tight " + (expected && !on ? "text-predict" : "")}>
          {stat.label}
          {focusRates ? (
            <span className="text-xs">
              ({roll !== null ? `${roll} / ` : ""}
              {focusRates[stat.id]}%)
            </span>
          ) : null}
          {expected ? (
            <span className="ml-1 inline-block size-1.5 rounded-full bg-predict align-middle" aria-hidden="true" />
          ) : null}
        </span>
        <span className="text-center text-xs font-bold tabular-nums leading-tight">
          {statChangeLabel(shownStat(stat.id), on)}
        </span>
        {expected ? <span className="sr-only">成長予測あり</span> : null}
      </button>
    );
  }

  function commitStat(id: StatId) {
    const raw = statDraft[id];
    if (raw === undefined) return;
    const digits = raw.replace(/\D/g, "");
    setState((current) => {
      const sheet = { ...(current.stats[current.active] ?? {}) };
      if (digits === "") delete sheet[id];
      else sheet[id] = clampStatValue(Number(digits));
      return { ...current, stats: { ...current.stats, [current.active]: sheet } };
    });
    setStatDraft((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function statRateCard(stat: (typeof STATS)[number]) {
    const { hits, total } = growthRate(levels, stat.id);
    const pct = total === 0 ? null : Math.round((hits / total) * 100);
    const stored = state.stats[state.active]?.[stat.id];
    const shown = statDraft[stat.id] ?? (stored === undefined ? "" : String(stored));
    const editable = focusIndex === 0;
    return (
      <div key={stat.id} className="rounded-xl bg-surface px-1 py-2 text-center">
        <p className="text-xs text-muted">{stat.short}</p>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${stat.label}の初期値`}
          disabled={!editable}
          value={shown}
          onFocus={() => setStatDraft((current) => ({ ...current, [stat.id]: shown }))}
          onChange={(event) =>
            setStatDraft((current) => ({ ...current, [stat.id]: event.target.value.replace(/\D/g, "").slice(0, 3) }))
          }
          onBlur={() => commitStat(stat.id)}
          className="mt-1 h-10 w-full rounded-md border border-border bg-surface-2 text-center text-sm font-bold tabular-nums text-fg outline-none disabled:opacity-70"
        />
        <p className="font-display text-lg font-bold tabular-nums text-fg">{pct === null ? "–" : `${pct}%`}</p>
        <p className="text-xs tabular-nums text-muted">
          {hits}/{total}
        </p>
      </div>
    );
  }

  function confirmedButton() {
    const on = activeRow.confirmed;
    return (
      <button
        key="confirmed"
        type="button"
        aria-pressed={on}
        aria-label="確定済み"
        disabled={previewing}
        onClick={toggleConfirmed}
        className={
          "flex min-h-16 flex-col items-center justify-center rounded-xl border px-1 text-sm font-medium " +
          (on ? "border-confirm bg-confirm text-confirm-fg" : "border-border bg-surface-2 text-muted")
        }
      >
        <span className="text-center text-sm font-bold leading-tight">確定</span>
        <span className={"text-lg leading-none " + (on ? "text-confirm-fg" : "text-muted")}>{on ? "✓" : "—"}</span>
      </button>
    );
  }

  return (
    <main
      className="mx-auto min-h-dvh w-full max-w-3xl bg-bg px-4 pb-32 pt-4"
      style={PROTAGONIST_THEMES[protagonist].vars as CSSProperties}
    >
      <header className="border-b border-border pb-4">
        <h1 className="font-display text-3xl font-bold text-fg">FE万紫千紅 成長メモ</h1>
        <p className="mt-1 text-sm font-bold" style={{ color: PROTAGONIST_THEMES[protagonist].accent }}>
          {protagonistName(protagonist)}編
        </p>
        {installEvent ? (
          <button
            type="button"
            onClick={() => {
              const pending = installEvent;
              pending
                .prompt()
                .then(() => pending.userChoice)
                .then(() => setInstallEvent(null))
                .catch(() => {});
            }}
            className="mt-2 inline-flex h-10 items-center rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            ホーム画面に追加
          </button>
        ) : iosHint ? (
          <a
            href="/?install=1&platform=ios"
            className="mt-2 inline-flex h-10 items-center rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
          >
            ホーム画面に追加
          </a>
        ) : null}
      </header>

      <div
        className={
          namePinned
            ? "sticky top-0 z-30 -mx-4 border-b border-border bg-bg px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2"
            : "mt-4"
        }
      >
        <div className="flex items-end justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={toggleNamePin}
                  aria-pressed={namePinned}
                  aria-label={namePinned ? "名前の固定を外す" : "名前を画面上部に固定"}
                  className={
                    "mb-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border " +
                    (namePinned ? "border-gold bg-gold text-gold-fg" : "border-border bg-surface text-muted")
                  }
                >
                  <Pin className="size-4" aria-hidden="true" />
                </button>
                <p
                  className={
                    "font-display font-bold leading-tight text-fg " +
                    (state.active.length >= 8 ? "shrink-0 text-2xl sm:text-3xl" : "shrink-0 text-3xl sm:text-4xl")
                  }
                  title={state.active.length >= 8 ? state.active : undefined}
                >
                  {state.active.length >= 8 ? `${state.active.slice(0, 7)}…` : state.active}
                </p>
                <button
                  type="button"
                  onClick={() => chooseFocus(focusMode === "open" ? "latest" : "open")}
                  aria-label={
                    focusMode === "open"
                      ? "今は先頭未確定。押すと最新入力に切り替えて、その記録を選ぶ"
                      : "今は最新入力。押すと先頭未確定に切り替えて、その記録を選ぶ"
                  }
                  className="mb-0.5 h-10 shrink-0 rounded-full bg-primary px-3 text-xs font-medium text-primary-fg"
                >
                  {focusMode === "open" ? "先頭未確定" : "最新入力"}
                </button>
              </div>
            </div>
            <p className="shrink-0 pb-1 text-sm tabular-nums text-muted">{levels.length}回</p>
        </div>
      </div>

      <section aria-label="キャラクター">
        <div className="mt-3 flex gap-2">
          {typeof window !== "undefined" && "AndroidGrowth" in window ? null : (
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              className={
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border " +
                (listening ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-fg")
              }
            >
              <Mic className="size-5" aria-hidden="true" />
              <span className="sr-only">{listening ? "音声入力を止める" : "名前をマイクで言う"}</span>
            </button>
          )}
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface px-3">
            <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVoiceNote("");
              }}
              placeholder="名前で検索"
              className="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-muted"
              aria-label="キャラクター名で検索"
            />
          </label>
          <button
            type="button"
            onClick={() => setSorting(true)}
            aria-label="並び順"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-fg"
          >
            <ArrowUpDown className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label="設定"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-fg"
          >
            <Settings className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 min-h-5 text-sm text-gold" aria-live="polite">
          {voiceNote}
        </p>
        <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
          {shown.map((unit) => {
            const on = unit.name === state.active;
            return (
              <button
                key={unit.name}
                ref={(element) => {
                  if (element) chipRefs.current.set(unit.name, element);
                  else chipRefs.current.delete(unit.name);
                }}
                type="button"
                onClick={() => selectUnit(unit.name)}
                className={"h-11 shrink-0 rounded-full px-3 text-sm font-medium " + (on ? "bg-primary text-primary-fg" : "bg-surface-2 text-fg")}
                aria-pressed={on}
              >
                {unit.name}
              </button>
            );
          })}
          {shown.length === 0 && query.trim() ? (
            <button
              type="button"
              onClick={addFromQuery}
              className="h-11 shrink-0 rounded-full bg-gold px-3 text-sm font-medium text-gold-fg"
            >
              「{query.trim()}」を追加
            </button>
          ) : null}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-border bg-surface p-3" aria-label="レベルアップの記録">
        <div className="mb-3">
          <p className="text-xs text-muted">
            {previewing
              ? `${nextIndex + previewAhead}回目（予測プレビュー）`
              : editing === null
                ? `${nextIndex}回目`
                : `${editing + 1}回目を修正`}
            {previewing
              ? "（記録はできません。レベルをタップで前後へ移動）"
              : draftingFirst
                ? draftSeed
                  ? "（次のレベルへで先の予測を確認）"
                  : null
                : "（レベルをタップで前後へ移動）"}
          </p>
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              {draftingFirst && !previewing ? (
                <span className="inline-flex items-center gap-2">
                  <LevelAfterField
                    key={state.active}
                    before={focusLevel.before}
                    value={focusLevel.after}
                    onCommit={setAfterLevel}
                    large
                  />
                  {draftSeed ? (
                    <button
                      type="button"
                      onClick={() => goLevel(1)}
                      aria-label="次のレベルへ"
                      className="h-12 rounded-full border border-border bg-surface-2 px-3 text-sm font-bold text-fg"
                    >
                      次のレベルへ
                    </button>
                  ) : null}
                </span>
              ) : (
                <p className="font-display text-3xl font-bold tabular-nums leading-tight text-fg">
                  <button
                    type="button"
                    onClick={() => goLevel(-1)}
                    disabled={focusIndex <= 0}
                    aria-label="前のレベルへ"
                    className="disabled:text-muted/40"
                  >
                    {focusLevel.before}
                  </button>
                  <span className="px-1 text-muted">→</span>
                  <button
                    type="button"
                    onClick={() => goLevel(1)}
                    disabled={editing === null && draftSeedValue === null}
                    aria-label="次のレベルへ"
                    className="disabled:text-muted/40"
                  >
                    {focusLevel.after}
                  </button>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPickingClass(true)}
              aria-label={`兵種 ${editing === null ? activeClass.name : focusClassName}`}
              className="mb-0.5 max-w-[46%] shrink-0 rounded-full bg-surface-2 px-3 py-2 text-center text-sm font-bold leading-tight text-fg"
            >
              {editing === null ? activeClass.name : focusClassName}
            </button>
          </div>
          {mountBlockAnimal ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPickingAnimal(true)}
                className="rounded-full bg-surface-2 px-3 py-2 text-sm font-bold text-fg"
              >
                {displayMount ? `騎乗：${displayMount.animal}` : `騎乗動物（${ANIMAL_TYPE_LABEL[mountBlockAnimal.type]}）`}
              </button>
              {displayMount ? (
                <span className="flex items-center gap-1">
                  <span className="text-xs text-muted">親密度</span>
                  {[0, 1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={displayMount.affection === value}
                      onClick={() => setMount({ animal: displayMount.animal, affection: value })}
                      className={
                        "size-8 rounded-full text-sm font-bold " +
                        (displayMount.affection === value ? "bg-primary text-primary-fg" : "bg-surface-2 text-fg")
                      }
                    >
                      {value}
                    </button>
                  ))}
                </span>
              ) : activeMount ? (
                <span className="text-xs text-muted">今の動物はこの兵種では乗れません</span>
              ) : null}
              {mountBlockAnimal.multiplier > 1 ? (
                <span className="text-xs text-muted">動物補正×{mountBlockAnimal.multiplier}</span>
              ) : null}
            </div>
          ) : null}
          {currentRecs.length > 0 || nextRecs.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {currentRecs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setRecList({ timing: "now", items: currentRecs })}
                  className="rounded-full bg-predict px-3 py-2 text-sm font-bold text-predict-fg"
                >
                  現在転職推奨（{currentRecs.length}）
                </button>
              ) : null}
              {nextRecs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setRecList({ timing: "next", items: nextRecs })}
                  className="rounded-full border border-predict bg-surface-2 px-3 py-2 text-sm font-bold text-fg"
                >
                  次回転職推奨（{nextRecs.length}）
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {STAT_INPUT_ROWS.flatMap((row) =>
            row.length === 1
              ? [statButton(row[0] ?? "hp"), confirmedButton()]
              : row.map((id) => statButton(id)),
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {previewing ? (
            <button
              type="button"
              onClick={() => setPreviewAhead(0)}
              className="h-14 rounded-xl border border-predict bg-surface-2 text-base font-bold text-fg sm:col-span-2"
            >
              予測プレビュー中（記録できません）— タップで記録できる回へ戻る
            </button>
          ) : editing === null ? (
            <button
              type="button"
              onClick={recordLevel}
              className="h-14 rounded-xl bg-primary text-lg font-bold text-primary-fg sm:col-span-2"
            >
              記録する
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setDraft(emptyGrowth());
                }}
                className="h-12 rounded-xl border border-border bg-surface-2 font-medium text-fg"
              >
                新しい記録へ
              </button>
              <button
                type="button"
                onClick={skipSelected}
                disabled={levels[editing]?.confirmed === true}
                className="h-12 rounded-xl border border-primary bg-primary font-bold text-primary-fg disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-2 disabled:text-muted"
              >
                この回をスキップ(資格試験)
              </button>
            </>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <span className="mr-1 text-xs text-muted">優先</span>
          {SHORT_STATS.map((stat) => {
            const on = activePriorities.includes(stat.id);
            return (
              <button
                key={stat.id}
                type="button"
                aria-pressed={on}
                onClick={() => togglePriority(stat.id)}
                className={
                  "h-8 min-w-9 rounded-full px-2 text-sm font-bold " +
                  (on ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted")
                }
              >
                {stat.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2">
          <label className="text-xs text-muted" htmlFor="unit-note">
            メモ（{state.active}）
          </label>
          <textarea
            id="unit-note"
            value={state.notes?.[state.active] ?? ""}
            onChange={(event) => {
              const text = event.target.value;
              setState((current) => {
                const notes = { ...(current.notes ?? {}) };
                if (text) notes[current.active] = text;
                else delete notes[current.active];
                return { ...current, notes };
              });
            }}
            rows={2}
            maxLength={2000}
            placeholder="育成方針などをメモできます"
            className="mt-1 w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg"
          />
        </div>
        <div className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs text-muted">Seed（成長予測）</p>
            {focusSeed ? (
              predicted ? (
                <p className="text-xs font-bold text-predict">予測を表示中</p>
              ) : (
                <p className="text-xs text-muted">このキャラの予測データがありません</p>
              )
            ) : null}
          </div>
          <button
            type="button"
            onClick={openSeedPad}
            disabled={previewing}
            aria-expanded={seedPadOpen}
            className="mt-1 flex h-12 w-full items-center justify-between rounded-xl border border-border bg-surface-2 px-3 disabled:cursor-not-allowed"
          >
            <span className="text-lg font-bold tabular-nums tracking-[0.2em] text-fg">{focusSeed ?? "未設定"}</span>
            <span className="text-xs text-muted">
              {previewing ? "予測プレビューのSeed" : focusSeedIsAuto ? "前の記録から自動" : "タップで入力"}
            </span>
          </button>
          {seedPadOpen ? (
            <div className="mt-2 rounded-xl border border-border bg-surface-2 p-2">
              <p className="px-1 pb-2 text-center text-xl font-bold tabular-nums tracking-[0.3em] text-fg" aria-live="polite">
                {seedDraft.padEnd(8, "・")}
              </p>
              <div className="grid grid-cols-4 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "A", "B", "C", "D", "E", "F", "0"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSeedDraft((current) => (current.length >= 8 ? current : current + key))}
                    className="h-11 rounded-lg border border-border bg-surface text-base font-bold text-fg"
                  >
                    {key}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSeedDraft((current) => current.slice(0, -1))}
                  className="h-11 rounded-lg border border-border bg-surface text-sm font-medium text-fg"
                >
                  1文字削除
                </button>
                <button
                  type="button"
                  onClick={() => setSeedPadOpen(false)}
                  className="h-11 rounded-lg border border-border bg-surface text-sm font-medium text-muted"
                >
                  閉じる
                </button>
                <button
                  type="button"
                  onClick={commitSeed}
                  disabled={seedDraft.length !== 8}
                  className="h-11 rounded-lg bg-confirm text-sm font-bold text-confirm-fg disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted"
                >
                  決定
                </button>
              </div>
            </div>
          ) : null}
          <p className="mt-1 text-xs text-muted">
            Seedを入力すると、その回から自動で進みます。修正すると、それ以降の回のSeedを再計算します。
          </p>
          {showSeedOps ? (
            <>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={skipSeed}
                  disabled={previewing || focusSeedValue === null}
                  className="h-11 rounded-xl border border-border bg-surface-2 text-sm font-bold text-fg disabled:cursor-not-allowed disabled:text-muted"
                >
                  Seedを1つ飛ばす
                </button>
                <button
                  type="button"
                  onClick={fillSeedFromPrevious}
                  disabled={previewing || (editing === null ? !autoSeed : !prevSeedForFocus)}
                  className="h-11 rounded-xl border border-border bg-surface-2 text-sm font-bold text-fg disabled:cursor-not-allowed disabled:text-muted"
                >
                  前シードから自動計算
                </button>
              </div>
              <div className="mt-2">
                <button
                  type="button"
                  onClick={deleteSeed}
                  disabled={previewing || (editing === null ? !draft.seed && !autoSeed : !levels[editing]?.seed)}
                  className="h-10 w-full rounded-xl border border-border bg-surface-2 text-xs font-bold text-fg disabled:cursor-not-allowed disabled:text-muted"
                >
                  Seedを削除
                </button>
              </div>
              <p className="mt-1 text-xs text-muted">
                記録は残したまま、この回のSeedを飛ばして以降のSeedを1つずつ前へずらします。
              </p>
            </>
          ) : null}
        </div>
        {editing !== null ? (
          <p className="mt-2 text-xs text-muted">
            {levels[editing]?.confirmed
              ? "確定済みの回はスキップできません。確定を外すと、その回以降も外れます。"
              : "選んだ回を消し、それより後の記録を1つずつ前へ詰めます。Seedも1つ前倒しします。"}
          </p>
        ) : null}
      </section>

      {undo ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2">
          <p className="text-sm text-fg">{undo.label}</p>
          <button
            type="button"
            onClick={restoreUndo}
            className="flex h-10 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium text-gold"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            戻す
          </button>
        </div>
      ) : null}

      <section className="mt-5" aria-label="成長率">
        <h2 className="text-sm font-medium text-muted">成長率</h2>
        <p className="mt-1 text-xs text-muted">初期値は一番低いレベルのときだけ変更できます。</p>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {STAT_LEAD.map((stat) => statRateCard(stat))}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {STAT_REAR.map((stat) => statRateCard(stat))}
        </div>
      </section>

      <section className="mt-5" aria-label="記録一覧" ref={recordsRef}>
        <div className="mb-2 flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted">記録一覧</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => saveTable("csv")}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => saveTable("tsv")}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
            >
              TSV
            </button>
            <button
              type="button"
              onClick={() => requestImport("csv")}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
            >
              CSV読込
            </button>
            <button
              type="button"
              onClick={() => requestImport("tsv")}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
            >
              TSV読込
            </button>
            <button
              type="button"
              onClick={exportBackup}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
            >
              バックアップ保存
            </button>
            <button
              type="button"
              onClick={() => requestImport("json")}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm font-medium text-fg"
            >
              バックアップ復元
            </button>
          </div>
        </div>
        <input
          ref={csvInputRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) importTable("csv", file);
          }}
        />
        <input
          ref={tsvInputRef}
          type="file"
          accept=".tsv,text/tab-separated-values,text/plain"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) importTable("tsv", file);
          }}
        />
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) importTable("json", file);
          }}
        />
        {importNote ? <p className="mb-2 text-xs text-gold">{importNote}</p> : null}
        {pendingRestore ? (
          <div className="mb-3 rounded-xl border border-border bg-surface-2 p-3">
            <p className="text-sm text-fg">
              {pendingRestore.kind === "full"
                ? "バックアップから復元します。全主人公のデータが入れ替わります（復元後も「元に戻す」で取り消せます）。"
                : "旧形式のバックアップをカイ編のデータとして復元します。他の主人公のデータはそのままです（復元後も「元に戻す」で取り消せます）。"}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={doRestore}
                className="h-11 flex-1 rounded-xl bg-primary text-sm font-bold text-primary-fg"
              >
                復元する
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="h-11 flex-1 rounded-xl border border-border bg-surface text-sm font-medium text-fg"
              >
                やめる
              </button>
            </div>
          </div>
        ) : null}
        {confirmClear ? (
          <div className="mb-3 rounded-xl border border-border bg-surface-2 p-3">
            <p className="text-sm text-fg">
              {protagonistName(protagonist)}編の全員の成長記録を消します。他の主人公のデータと、名簿・並び順は残ります。
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={clearAllRecords}
                className="h-11 flex-1 rounded-xl bg-primary text-sm font-bold text-primary-fg"
              >
                消す
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="h-11 flex-1 rounded-xl border border-border bg-surface text-sm font-medium text-fg"
              >
                やめる
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="mb-3 h-10 rounded-full border border-border px-3 text-sm font-medium text-muted"
          >
            全記録クリア
          </button>
        )}
        <p className="mb-2 text-xs text-muted">
          行を選ぶと修正・スキップ。先頭の→の右だけ変えられ、あとは自動で続きます。
        </p>
        {levels.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">
            まだ記録がありません。
          </p>
        ) : (
          <div>
            <div className="flex items-center px-1 pb-1 text-center text-xs text-muted">
              <span className="w-24 shrink-0">Lv</span>
              <span className="grid flex-1 grid-cols-5">
                {STAT_LEAD.map((stat) => (
                  <span key={stat.id}>{stat.short}</span>
                ))}
              </span>
              <span className="w-3 shrink-0" aria-hidden="true" />
              <span className="grid flex-1 grid-cols-4">
                {STAT_REAR.map((stat) => (
                  <span key={stat.id}>{stat.short}</span>
                ))}
              </span>
            </div>
            {levels.some((row) => row.confirmed) ? (
              <button
                type="button"
                aria-expanded={!foldConfirmed}
                onClick={() => setFoldConfirmed((current) => !current)}
                className="mb-2 h-11 w-full rounded-xl border border-border bg-surface-2 text-sm font-medium text-fg"
              >
                {foldConfirmed
                  ? `確定済みを${levels.filter((row) => row.confirmed).length}件表示`
                  : "確定済みを畳む"}
              </button>
            ) : null}
            <ol className="flex flex-col gap-1">
              {visibleRecordIndexes(levels, foldConfirmed).map((index) => {
                const row = levels[index];
                if (!row) return null;
                const selected = editing === index;
                const marked = levelLabel(afterLevel, index);
                const rowClass =
                  "flex min-h-11 w-full items-center rounded-xl border px-1 py-1 " +
                  (selected ? "border-gold bg-surface" : "border-transparent bg-surface");
                const choose = () => {
                  if (selected) {
                    setEditing(null);
                    setDraft(emptyGrowth());
                    return;
                  }
                  setEditing(index);
                  setDraft({ ...row });
                };
                if (index === 0) {
                  const ends = levelEnds(afterLevel, 0);
                  return (
                    <li key={`${state.active}-0`}>
                      <div className={rowClass} data-selected={selected ? "true" : undefined}>
                        <span className="flex w-24 shrink-0 flex-col items-center justify-center">
                          <LevelAfterField
                            key={state.active}
                            before={ends.before}
                            value={ends.after}
                            onCommit={setAfterLevel}
                            confirmed={row.confirmed}
                          />
                          <span className="text-[10px] leading-tight text-muted">{row.className ?? "平民"}</span>
                          {row.mount ? (
                            <span className="text-[10px] leading-tight text-muted">
                              {row.mount.animal}・{row.mount.affection}
                            </span>
                          ) : null}
                        </span>
                        <button
                          type="button"
                          onClick={choose}
                          aria-pressed={selected}
                          aria-label={`${marked} ${row.confirmed ? "確定済み" : "未確定"} ${grewLabel(row)}`}
                          className="flex min-h-11 flex-1 items-center"
                        >
                          <GrowthDots row={row} predicted={predictGrowth(row.seed, state.active, row.className ?? "平民", { mount: mountOfRow(row), level: levelEnds(afterLevel, index).after, part3: state.part3 === true })} />
                        </button>
                      </div>
                    </li>
                  );
                }
                return (
                  <li key={`${state.active}-${index}`}>
                    <button
                      type="button"
                      onClick={choose}
                      aria-pressed={selected}
                      data-selected={selected ? "true" : undefined}
                      aria-label={`${marked} ${row.confirmed ? "確定済み" : "未確定"} ${grewLabel(row)}`}
                      className={rowClass}
                    >
                      <span className="flex w-24 shrink-0 flex-col items-center justify-center text-xs tabular-nums text-muted">
                        <span className="flex items-center gap-1">
                          {row.confirmed ? (
                            <span className="font-bold text-confirm" aria-hidden="true">
                              ✓
                            </span>
                          ) : null}
                          {marked}
                        </span>
                        <span className="text-[10px] leading-tight">{row.className ?? "平民"}</span>
                        {row.mount ? (
                          <span className="text-[10px] leading-tight">
                            {row.mount.animal}・{row.mount.affection}
                          </span>
                        ) : null}
                      </span>
                      <GrowthDots row={row} predicted={predictGrowth(row.seed, state.active, row.className ?? "平民", { mount: mountOfRow(row), level: levelEnds(afterLevel, index).after, part3: state.part3 === true })} />
                    </button>
                  </li>
                );
              })}
            </ol>
            {foldConfirmed && levels.every((row) => row.confirmed) ? (
              <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-sm text-muted">
                未確定の記録はありません。
              </p>
            ) : null}
          </div>
        )}
        <p className="mt-3 text-xs text-muted">
          記録はこの端末の中に保存されます。ホーム画面に追加すると、ブラウザを閉じても開けます。
        </p>
      </section>

      <section className="mt-5" aria-label="抽出">
        <h2 className="text-sm font-medium text-muted">抽出</h2>

        <h3 className="mt-3 text-sm font-medium text-fg">合計能力値</h3>
        <p className="mt-1 text-xs text-muted">未確定をレベルの低い順に数えて、その回の伸びがこの個数以下のキャラ。確定済みは回数に入りません。</p>
        <div className="mt-2 flex items-center gap-2">
          <div className="flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full border border-border bg-surface px-3 text-sm text-fg">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="未確定の回数"
              value={nthDraft ?? String(openNth)}
              onFocus={() => setNthDraft(String(openNth))}
              onChange={(event) => setNthDraft(event.target.value.replace(/\D/g, "").slice(0, 2))}
              onBlur={() => {
                setOpenNth(boundedCount(nthDraft ?? "", openNth, 99));
                setNthDraft(null);
              }}
              className="h-11 w-11 rounded-lg border border-border bg-surface-2 text-center text-base font-bold tabular-nums text-fg outline-none"
            />
            <span className="shrink-0">回目の伸びが</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="伸びた能力の上限"
              value={capDraft ?? String(growthCap)}
              onFocus={() => setCapDraft(String(growthCap))}
              onChange={(event) => setCapDraft(event.target.value.replace(/\D/g, "").slice(0, 2))}
              onBlur={() => {
                setGrowthCap(boundedCount(capDraft ?? "", growthCap, 9));
                setCapDraft(null);
              }}
              className="h-11 w-11 rounded-lg border border-border bg-surface-2 text-center text-base font-bold tabular-nums text-fg outline-none"
            />
            <span className="shrink-0">個以下</span>
          </div>
          <button
            type="button"
            onClick={extractLowGrowth}
            className="h-12 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
          >
            抽出
          </button>
        </div>
        <ExtractedNames
          names={lowNames}
          active={state.active}
          label={(name) => {
            const row = nthOpenRow(state.records[name], openNth);
            return row ? `${grownCount(row)}個` : "";
          }}
          onPick={openExtracted}
        />

        <h3 className="mt-5 text-sm font-medium text-fg">指定能力値</h3>
        <p className="mt-1 text-xs text-muted">未確定で、選んだ能力が伸びていない記録があるキャラ。</p>
        <div className="mt-2 flex items-center gap-2">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface px-3 text-sm text-fg">
            <span className="shrink-0">伸びなし</span>
            <select
              aria-label="指定する能力"
              value={missStat}
              onChange={(event) => setMissStat(event.target.value as StatId)}
              className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-2 text-base text-fg"
            >
              {STATS.map((stat) => (
                <option key={stat.id} value={stat.id}>
                  {stat.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={extractMissingStat}
            className="h-12 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
          >
            抽出
          </button>
        </div>
        <ExtractedNames
          names={statNames}
          active={state.active}
          label={(name) =>
            `${(state.records[name] ?? []).filter((row) => !row.confirmed && !row[missStat]).length}件`
          }
          onPick={openExtracted}
        />

        <h3 className="mt-5 text-sm font-medium text-fg">未確定記録なし</h3>
        <p className="mt-1 text-xs text-muted">記録が1件以上あり、すべて確定済みのキャラ。</p>
        <button
          type="button"
          onClick={extractNoOpen}
          className="mt-2 h-12 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
        >
          抽出
        </button>
        <ExtractedNames
          names={closedNames}
          active={state.active}
          label={(name) => `${state.records[name]?.length ?? 0}回`}
          onPick={openExtracted}
        />
        {lowNames || statNames || closedNames ? (
          <button
            type="button"
            onClick={() => {
              setLowNames(null);
              setStatNames(null);
              setClosedNames(null);
            }}
            className="mt-3 h-10 rounded-full border border-border px-3 text-sm font-medium text-muted"
          >
            抽出結果をクリア
          </button>
        ) : null}

        <h3 className="mt-5 text-sm font-medium text-fg">成長Seed特定</h3>
        <p className="mt-1 text-xs text-muted">
          記録した成長の並びから、その区間の開始Seedを全件探索で特定します。端末のスペックに応じて時間がかかります（全件で数分〜数十分かかる場合があります）。
        </p>
        <div className="mt-2 flex items-center gap-2">
          <div className="flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full border border-border bg-surface px-3 text-sm text-fg">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="探索開始レベル"
              value={seedSearchFrom ?? String(seedSearchDefaultFrom)}
              onChange={(event) => setSeedSearchFrom(event.target.value.replace(/\D/g, "").slice(0, 3))}
              className="h-11 w-11 rounded-lg border border-border bg-surface-2 text-center text-base font-bold tabular-nums text-fg outline-none"
            />
            <span className="shrink-0">レベルから</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="探索終了レベル"
              value={seedSearchTo ?? String(seedSearchDefaultTo)}
              onChange={(event) => setSeedSearchTo(event.target.value.replace(/\D/g, "").slice(0, 3))}
              className="h-11 w-11 rounded-lg border border-border bg-surface-2 text-center text-base font-bold tabular-nums text-fg outline-none"
            />
            <span className="shrink-0">レベルまで</span>
          </div>
          {seedSearching ? (
            <button
              type="button"
              onClick={() => {
                seedSearchCancelRef.current = true;
              }}
              className="h-12 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
            >
              中断
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startSeedSearch(false)}
              className="h-12 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
            >
              探索
            </button>
          )}
        </div>
        <label className="mt-2 flex cursor-pointer items-center gap-1 text-xs font-bold text-fg">
          <input
            type="checkbox"
            checked={seedSearchStopAtFirst}
            onChange={(event) => setSeedSearchStopAtFirst(event.target.checked)}
            className="size-4 shrink-0 accent-emerald-500"
          />
          候補が見つかった時点で完了とする
        </label>
        {seedSearchConfirm ? (
          <div className="mt-2 rounded-xl border border-border bg-surface-2 p-3">
            <p className="text-xs text-fg">
              記録が3レベル分以下です。記録が少ない場合は特定できない場合があります。このまま探索しますか？
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setSeedSearchConfirm(false)}
                className="h-10 flex-1 rounded-xl border border-border bg-surface text-xs font-bold text-fg"
              >
                やめる
              </button>
              <button
                type="button"
                onClick={() => startSeedSearch(true)}
                className="h-10 flex-1 rounded-xl bg-primary text-xs font-bold text-primary-fg"
              >
                このまま探索
              </button>
            </div>
          </div>
        ) : null}
        {seedSearching && seedSearchTarget ? (
          <p className="mt-2 text-xs text-muted">
            探索対象：{seedSearchTarget.unit}（{seedSearchTarget.fromLevel}レベルから{seedSearchTarget.toLevel}
            レベルまで）
          </p>
        ) : null}
        {seedSearching && seedSearchProgress ? (
          <p className="mt-2 text-xs text-muted" aria-live="polite">
            探索中… {((seedSearchProgress.scanned / SEED_SEARCH_SPACE) * 100).toFixed(1)}%（候補 {seedSearchProgress.found}{" "}
            件）
            {seedSearchProgress.scanned > 0
              ? `／残り約${formatEta(seedSearchProgress.elapsedMs * (SEED_SEARCH_SPACE - seedSearchProgress.scanned) / seedSearchProgress.scanned)}`
              : ""}
          </p>
        ) : null}
        {seedSearchNote ? <p className="mt-2 text-xs text-muted">{seedSearchNote}</p> : null}
        {seedSearchCandidates.length > 0 && seedSearchTarget ? (
          <p className="mt-2 text-xs font-bold text-fg">Seed適用先：{seedSearchTarget.unit}</p>
        ) : null}
        {seedSearchCandidates.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {seedSearchCandidates.map((candidate) => (
              <li
                key={candidate}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2"
              >
                <span className="text-sm font-bold tabular-nums text-fg">{formatSeed(candidate)}</span>
                <button
                  type="button"
                  onClick={() => applySeedCandidate(candidate)}
                  className="h-9 shrink-0 rounded-full bg-primary px-3 text-xs font-bold text-primary-fg"
                >
                  このSeedを設定
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <section className="mt-8" aria-label="画面の点灯">
        <label className="flex h-12 items-center gap-2 rounded-full border border-border bg-surface px-3 text-sm text-fg">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label="端末をアクティブに保つ秒数"
            placeholder="未指定"
            value={wakeDraft ?? (wakeSeconds === null ? "" : String(wakeSeconds))}
            onFocus={() => setWakeDraft(wakeSeconds === null ? "" : String(wakeSeconds))}
            onChange={(event) => setWakeDraft(event.target.value.replace(/\D/g, "").slice(0, 6))}
            onBlur={() => {
              const raw = (wakeDraft ?? "").replace(/\D/g, "");
              if (!raw) {
                setWakeSeconds(null);
                localStorage.removeItem(WAKE_KEY);
              } else {
                const next = Math.min(999999, Math.max(1, Number(raw)));
                setWakeSeconds(next);
                localStorage.setItem(WAKE_KEY, String(next));
              }
              setWakeDraft(null);
            }}
            className="h-11 w-20 rounded-lg border border-border bg-surface-2 text-center text-base font-bold tabular-nums text-fg outline-none placeholder:font-normal placeholder:text-muted"
          />
          <span className="min-w-0 leading-tight">秒は端末をアクティブに保つ</span>
        </label>
        <p className="mt-2 text-xs text-muted">
          {wakeSupported
            ? "空欄のときは端末の設定のままです。秒数を入れると、そのあいだ操作がなくても画面が消えません。"
            : "このブラウザでは画面のロックを止められません。"}
        </p>
      </section>
      <p className="mt-8 text-center text-xs text-muted">
        FE成長メモ {APP_VERSION.startsWith("__") ? "dev" : `v${APP_VERSION}`}
      </p>
      {sorting ? (
        <OrderPanel
          names={units.map((unit) => unit.name)}
          active={state.active}
          onChange={(order) => setState((current) => ({ ...current, order }))}
          onClose={() => setSorting(false)}
        />
      ) : null}
      {pickingClass ? (
        <ClassPicker current={activeClass.name} onPick={changeClass} onClose={() => setPickingClass(false)} />
      ) : null}
      {pickingAnimal && mountBlockAnimal ? (
        <MountPicker
          type={mountBlockAnimal.type}
          current={displayMount?.animal ?? null}
          kaiRoute={protagonist === "kai"}
          part3={state.part3 === true}
          onPick={(name) =>
            setMount(name ? { animal: name, affection: displayMount?.animal === name ? displayMount.affection : 5 } : null)
          }
          onClose={() => setPickingAnimal(false)}
        />
      ) : null}
      {showSettings ? (
        <SettingsDialog
          part3={state.part3 === true}
          showSeedValues={showSeedValues}
          showSeedOps={showSeedOps}
          includeDivine={includeDivine}
          autoScrollSearch={autoScrollSearch}
          onTogglePart3={(checked) => setState((current) => ({ ...current, part3: checked }))}
          onToggleSetting={updateSetting}
          onShowLicenses={() => {
            setShowSettings(false);
            setShowLicenses(true);
          }}
          onClose={() => setShowSettings(false)}
        />
      ) : null}
      {showLicenses ? <LicenseDialog onClose={() => setShowLicenses(false)} /> : null}
      {recList ? (
        <RecommendationDialog
          timing={recList.timing}
          items={recList.items}
          currentClass={activeClass.name}
          currentCount={recList.timing === "now" ? currentCount : nextCount}
          priorityStats={activePriorities}
          currentPriorityCount={recList.timing === "now" ? currentPriorityCount : nextPriorityCount}
          onPick={(item) => {
            if (item.mountSwitch) {
              const best = item.variants.find((variant) => variant.mount);
              if (best?.mount) setMount({ animal: best.mount.animal, affection: best.mount.affection });
            } else {
              changeClass(item.className);
            }
            setRecList(null);
          }}
          onClose={() => setRecList(null)}
        />
      ) : null}
      <nav
        aria-label="主人公選択"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid w-full max-w-3xl grid-cols-4 gap-1 px-2 py-2">
          {PROTAGONISTS.map((item) => {
            const selected = item.id === protagonist;
            const theme = PROTAGONIST_THEMES[item.id];
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => switchProtagonist(item.id)}
                className={
                  "flex h-12 items-center justify-center gap-1.5 rounded-xl border text-sm " +
                  (selected ? "font-bold text-fg" : "border-transparent text-muted")
                }
                style={
                  selected
                    ? { borderColor: theme.accent, background: theme.vars["--color-surface-2"] }
                    : undefined
                }
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: theme.accent }}
                  aria-hidden="true"
                />
                <span className="truncate">{item.name}編</span>
              </button>
            );
          })}
        </div>
      </nav>
    </main>
  );
}
