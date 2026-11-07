import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, RotateCcw, Search } from "lucide-react";
import {
  DEFAULT_AFTER_LEVEL,
  KAI_ROSTER,
  STAT_INPUT_ROWS,
  STAT_LEAD,
  STAT_REAR,
  STATS,
  clampAfterLevel,
  defaultRecordIndex,
  emptyGrowth,
  firstOpenRow,
  grownCount,
  growthRate,
  growthTable,
  levelEnds,
  levelLabel,
  matchesQuery,
  matchSpokenName,
  normalizeSpeech,
  sanitizeGrowth,
  skipLevel,
  applyConfirmed,
  unitsWithOpenSparseGrowth,
  unitsMissingStat,
  visibleRecordIndexes,
  type Growth,
  type RecordFocus,
  type StatId,
  type Unit,
} from "@/lib/growth";

const STORAGE_KEY = "fe-kai-growth-v1";
const FOCUS_KEY = "fe-kai-growth-focus";

type SaveState = {
  active: string;
  records: Record<string, Growth[]>;
  bases: Record<string, number>;
  extras: Unit[];
};

type UndoSnap = {
  label: string;
  state: SaveState;
  editing: number | null;
  draft: Growth;
};

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const INITIAL: SaveState = {
  active: KAI_ROSTER[0]?.name ?? "カイ",
  records: {},
  bases: {},
  extras: [],
};

function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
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
    return {
      active: typeof parsed.active === "string" ? parsed.active : INITIAL.active,
      records,
      bases,
      extras,
    };
  } catch {
    return INITIAL;
  }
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

function GrowthDots({ row }: { row: Growth }) {
  return (
    <>
      <span className="grid flex-1 grid-cols-5">
        {STAT_LEAD.map((stat) => (
          <span key={stat.id} className="flex justify-center" aria-hidden="true">
            <span className={"size-3 rounded-full " + (row[stat.id] ? "bg-gold" : "border border-muted bg-transparent")} />
          </span>
        ))}
      </span>
      <span className="flex w-3 shrink-0 justify-center" aria-hidden="true">
        <span className="h-4 w-px bg-border" />
      </span>
      <span className="grid flex-1 grid-cols-4">
        {STAT_REAR.map((stat) => (
          <span key={stat.id} className="flex justify-center" aria-hidden="true">
            <span className={"size-3 rounded-full " + (row[stat.id] ? "bg-gold" : "border border-muted bg-transparent")} />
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
}: {
  before: number;
  value: number;
  onCommit: (next: number) => void;
  large?: boolean;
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

function isIosBrowser() {
  const ua = navigator.userAgent;
  const touchMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/.test(ua) || touchMac;
}

function isAndroidBrowser() {
  return /Android/i.test(navigator.userAgent);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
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
  const [state, setState] = useState<SaveState>(INITIAL);
  const [draft, setDraft] = useState<Growth>(emptyGrowth);
  const [editing, setEditing] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [undo, setUndo] = useState<UndoSnap | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [androidHint, setAndroidHint] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [growthCap, setGrowthCap] = useState(2);
  const [capDraft, setCapDraft] = useState<string | null>(null);
  const [lowNames, setLowNames] = useState<string[] | null>(null);
  const [missStat, setMissStat] = useState<StatId>("hp");
  const [statNames, setStatNames] = useState<string[] | null>(null);
  const [focusMode, setFocusMode] = useState<RecordFocus>("open");
  const [foldConfirmed, setFoldConfirmed] = useState(true);
  const recRef = useRef<SpeechRecLike | null>(null);
  const recordsRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setState(loadSave());
    setFocusMode(localStorage.getItem(FOCUS_KEY) === "latest" ? "latest" : "open");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, ready]);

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
    setAndroidHint(isAndroidBrowser() && !standalone);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  const units = useMemo(() => [...KAI_ROSTER, ...state.extras], [state.extras]);
  const levels = state.records[state.active] ?? [];
  const visible = units.filter((unit) => matchesQuery(unit, query));
  const voiceOptions = voiceNote.startsWith("候補:")
    ? voiceNote.replace("候補:", "").split("・").filter(Boolean)
    : [];
  const shown = voiceOptions.length ? visible.filter((unit) => voiceOptions.includes(unit.name)) : visible;

  function remember(label: string, next: SaveState, nextEditing: number | null = editing, nextDraft: Growth = draft) {
    setUndo({ label, state, editing, draft });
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
    setDraft(row ? { ...row } : emptyGrowth());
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
  }

  function chooseFocus(mode: RecordFocus) {
    setFocusMode(mode);
    localStorage.setItem(FOCUS_KEY, mode);
    focusRecord(state.active, mode, true);
  }

  function toggleStat(id: StatId) {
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
    const nextRows = [...levels, { ...draft }];
    const marked = levelLabel(afterOf(state), nextRows.length - 1);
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
    const nextRows = skipLevel(levels, editing);
    remember(
      `${removed}回目を消し、以降を前へ詰めました`,
      { ...state, records: { ...state.records, [state.active]: nextRows } },
      null,
      emptyGrowth(),
    );
  }

  function restoreUndo() {
    if (!undo) return;
    setState(undo.state);
    setEditing(undo.editing);
    setDraft(undo.draft);
    setUndo(null);
  }

  function addFromQuery() {
    const name = query.trim();
    if (!name) return;
    if (units.some((unit) => unit.name === name)) {
      selectUnit(name);
      return;
    }
    const extra = { name, readings: [normalizeSpeech(name)] };
    setUndo({ label: `${name}を追加しました`, state, editing, draft });
    setState((current) => ({
      ...current,
      active: name,
      extras: [...current.extras, extra],
    }));
    setEditing(null);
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
    const on = !activeRow.confirmed;
    if (editing === null) {
      const nextDraft = { ...draft, confirmed: on };
      if (!on || levels.every((row) => row.confirmed)) {
        setDraft(nextDraft);
        return;
      }
      remember(
        "ここまでを確定しました",
        {
          ...state,
          records: { ...state.records, [state.active]: applyConfirmed(levels, levels.length, true) },
        },
        null,
        nextDraft,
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

  function extractLowGrowth() {
    const raw = capDraft ?? String(growthCap);
    const parsed = Number(raw.replace(/\D/g, ""));
    const cap = raw !== "" && Number.isFinite(parsed) ? Math.min(9, Math.max(0, Math.round(parsed))) : growthCap;
    setGrowthCap(cap);
    setCapDraft(null);
    setLowNames(unitsWithOpenSparseGrowth(units.map((unit) => unit.name), state.records, cap));
  }

  function openExtracted(name: string) {
    setQuery("");
    setVoiceNote("");
    focusRecord(name, focusMode, true);
  }

  function extractMissingStat() {
    setStatNames(unitsMissingStat(units.map((unit) => unit.name), state.records, missStat));
  }

  function saveTable(kind: "csv" | "tsv") {
    const separator = kind === "csv" ? "," : "\t";
    const text = growthTable(
      state.records,
      units.map((unit) => unit.name),
      separator,
      state.bases,
    );
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = kind === "csv" ? "成長記録.csv" : "成長記録.tsv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const activeRow = editing === null ? draft : (levels[editing] ?? draft);
  const nextIndex = levels.length + 1;
  const afterLevel = afterOf(state);
  const focusIndex = editing === null ? levels.length : editing;
  const focusLevel = levelEnds(afterLevel, focusIndex);
  const draftingFirst = levels.length === 0;

  function statButton(id: StatId) {
    const stat = STATS.find((item) => item.id === id);
    if (!stat) return null;
    const on = activeRow[stat.id];
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        onClick={() => toggleStat(stat.id)}
        className={
          "flex min-h-16 flex-col items-center justify-center rounded-xl border px-1 text-sm font-medium " +
          (on ? "border-gold bg-gold text-gold-fg" : "border-border bg-surface-2 text-muted")
        }
      >
        <span className="text-center text-sm font-bold leading-tight">{stat.label}</span>
        <span className="text-xs">{on ? "伸びた" : "—"}</span>
      </button>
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
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-16 pt-4">
      <header className="border-b border-border pb-4">
        <h1 className="font-display text-3xl font-bold text-fg">FE万紫千紅 成長メモ</h1>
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
        ) : androidHint ? (
          <p className="mt-2 text-xs text-muted">Chromeのメニューから「ホーム画面に追加」すると、アプリのように開けます。</p>
        ) : null}
      </header>

      <section className="mt-4" aria-label="キャラクター">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">記録中</p>
            <div className="flex items-end gap-2">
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

        <div className="mt-3 flex gap-2">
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
            {editing === null ? `${nextIndex}回目` : `${editing + 1}回目を修正`}
          </p>
          {draftingFirst ? (
            <LevelAfterField
              key={state.active}
              before={focusLevel.before}
              value={focusLevel.after}
              onCommit={setAfterLevel}
              large
            />
          ) : (
            <p className="font-display text-3xl font-bold tabular-nums leading-tight text-fg">
              {focusLevel.before}
              <span className="px-1 text-muted">→</span>
              {focusLevel.after}
            </p>
          )}
          <p className="mt-1 text-xs text-muted">
            {draftingFirst
              ? "最初に上がったあとのレベルです。次からは自動で続きます。"
              : editing === null
                ? "押した能力だけ伸びた扱いです。"
                : "タップで即反映します。"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {STAT_INPUT_ROWS.flatMap((row) =>
            row.length === 1
              ? [statButton(row[0] ?? "hp"), confirmedButton()]
              : row.map((id) => statButton(id)),
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {editing === null ? (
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
                この回をスキップ
              </button>
            </>
          )}
        </div>
        {editing !== null ? (
          <p className="mt-2 text-xs text-muted">
            {levels[editing]?.confirmed
              ? "確定済みの回はスキップできません。確定を外すと、その回以降も外れます。"
              : "選んだ回を消し、それより後の記録を1つずつ前へ詰めます。"}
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
        <div className="mt-2 grid grid-cols-5 gap-2">
          {STAT_LEAD.map((stat) => {
            const { hits, total } = growthRate(levels, stat.id);
            const pct = total === 0 ? null : Math.round((hits / total) * 100);
            return (
              <div key={stat.id} className="rounded-xl bg-surface px-1 py-2 text-center">
                <p className="text-xs text-muted">{stat.short}</p>
                <p className="font-display text-lg font-bold tabular-nums text-fg">{pct === null ? "–" : `${pct}%`}</p>
                <p className="text-xs tabular-nums text-muted">
                  {hits}/{total}
                </p>
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {STAT_REAR.map((stat) => {
            const { hits, total } = growthRate(levels, stat.id);
            const pct = total === 0 ? null : Math.round((hits / total) * 100);
            return (
              <div key={stat.id} className="rounded-xl bg-surface px-1 py-2 text-center">
                <p className="text-xs text-muted">{stat.short}</p>
                <p className="font-display text-lg font-bold tabular-nums text-fg">{pct === null ? "–" : `${pct}%`}</p>
                <p className="text-xs tabular-nums text-muted">
                  {hits}/{total}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-5" aria-label="記録一覧" ref={recordsRef}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-muted">記録一覧</h2>
          <div className="flex gap-2">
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
          </div>
        </div>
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
                        <LevelAfterField
                          key={state.active}
                          before={ends.before}
                          value={ends.after}
                          onCommit={setAfterLevel}
                        />
                        {row.confirmed ? (
                          <span className="w-4 shrink-0 text-center font-bold text-confirm" aria-hidden="true">
                            ✓
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={choose}
                          aria-pressed={selected}
                          aria-label={`${marked} ${row.confirmed ? "確定済み" : "未確定"} ${grewLabel(row)}`}
                          className="flex min-h-11 flex-1 items-center"
                        >
                          <GrowthDots row={row} />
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
                      <span className="flex w-24 shrink-0 items-center justify-center gap-1 text-xs tabular-nums text-muted">
                        {row.confirmed ? (
                          <span className="font-bold text-confirm" aria-hidden="true">
                            ✓
                          </span>
                        ) : null}
                        {marked}
                      </span>
                      <GrowthDots row={row} />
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
        <p className="mt-1 text-xs text-muted">未確定のうち一番低い記録の、伸びた能力がこの個数以下のキャラ。</p>
        <div className="mt-2 flex items-center gap-2">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface px-3 text-sm text-fg">
            <span className="shrink-0">伸びが</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="伸びた能力の上限"
              value={capDraft ?? String(growthCap)}
              onFocus={() => setCapDraft(String(growthCap))}
              onChange={(event) => setCapDraft(event.target.value.replace(/\D/g, "").slice(0, 2))}
              onBlur={() => {
                const raw = capDraft ?? "";
                const parsed = Number(raw);
                if (raw !== "" && Number.isFinite(parsed)) setGrowthCap(Math.min(9, Math.max(0, Math.round(parsed))));
                setCapDraft(null);
              }}
              className="h-11 w-12 rounded-lg border border-border bg-surface-2 text-center text-base font-bold tabular-nums text-fg outline-none"
            />
            <span className="shrink-0">個以下</span>
          </label>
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
            const row = firstOpenRow(state.records[name]);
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
      </section>
    </main>
  );
}
