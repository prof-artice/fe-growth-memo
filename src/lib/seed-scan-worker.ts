import type { PreparedObservation } from "./growth-seed.ts";

/** Worker へ渡す観測データ（構造化複製できるプレーンな値だけにする）。 */
export type SeedScanObsData = {
  guaranteedMask: number;
  target: number;
  grownMask: number;
  drawBits: number[];
  drawRemainders: number[];
  drawWeights: number[];
};

export type SeedScanRequest = {
  type: "scan";
  obs: SeedScanObsData[];
  start: number;
  end: number;
};

export type SeedScanEvent =
  | { type: "progress"; scanned: number }
  | { type: "candidate"; seed: number }
  | { type: "done"; scanned: number };

export function serializePrepared(prepared: PreparedObservation[]): SeedScanObsData[] {
  return prepared.map((prep) => ({
    guaranteedMask: prep.guaranteedMask,
    target: prep.target,
    grownMask: prep.grownMask,
    drawBits: prep.draws.map((draw) => draw.bit),
    drawRemainders: prep.draws.map((draw) => draw.remainder),
    drawWeights: prep.draws.map((draw) => draw.weight),
  }));
}

/**
 * ワーカーの中で動く走査本体。growth-seed.ts の rollGrownMask /
 * matchObservations と同じ判定を、外部参照なしで再実装したもの
 * （Blob 化して使うため、この関数は自分以外のモジュール-scope を参照しない）。
 * 判定ロジックを変えるときは growth-seed.ts 側と必ずそろえること。
 * 一致は growth-seed.test.ts のワーカーソース実行テストで担保する。
 */
function seedScanWorkerMain(): void {
  const scope = globalThis as unknown as {
    onmessage: ((event: { data: SeedScanRequest }) => void) | null;
    postMessage: (message: SeedScanEvent) => void;
  };

  function expand(value: number, index: number): number {
    return (Math.imul(1812433253, (value ^ (value >>> 30)) >>> 0) + index) >>> 0;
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

  function rollGrownMask(seed: number, obs: SeedScanObsData): number {
    let x = expand(seed >>> 0, 0);
    let y = expand(x, 1);
    let z = expand(y, 2);
    let w = expand(z, 3);
    function next31(): number {
      const t = (x ^ ((x << 11) >>> 0)) >>> 0;
      const u = (w ^ (w >>> 19) ^ t ^ (t >>> 8)) >>> 0;
      x = y;
      y = z;
      z = w;
      w = u;
      return u & 0x7fffffff;
    }
    let bonusMask = 0;
    let grown = 0;
    const minGrown = Math.max(1, obs.target);
    for (let attempt = 0; attempt < 4; attempt++) {
      bonusMask = 0;
      for (let i = 0; i < obs.drawBits.length; i++) {
        const remainder = obs.drawRemainders[i] ?? 0;
        const bit = obs.drawBits[i] ?? 0;
        if (next31() % 1000000 < remainder * 10000) bonusMask |= bit;
      }
      grown = popcount(obs.guaranteedMask | bonusMask);
      if (grown >= minGrown) break;
    }
    while (grown < obs.target) {
      let totalWeight = 0;
      for (let i = 0; i < obs.drawBits.length; i++) {
        const bit = obs.drawBits[i] ?? 0;
        if (!((obs.guaranteedMask | bonusMask) & bit)) totalWeight += obs.drawWeights[i] ?? 0;
      }
      if (totalWeight <= 0) break;
      let ticket = next31() % totalWeight;
      for (let i = 0; i < obs.drawBits.length; i++) {
        const bit = obs.drawBits[i] ?? 0;
        if ((obs.guaranteedMask | bonusMask) & bit) continue;
        const weight = obs.drawWeights[i] ?? 0;
        if (ticket < weight) {
          bonusMask |= bit;
          grown += 1;
          break;
        }
        ticket -= weight;
      }
    }
    return obs.guaranteedMask | bonusMask;
  }

  function stepSeed(seed: number): number {
    const x = expand(seed >>> 0, 0);
    const y = expand(x, 1);
    const z = expand(y, 2);
    const w = expand(z, 3);
    const t = (x ^ ((x << 11) >>> 0)) >>> 0;
    const u = (w ^ (w >>> 19) ^ t ^ (t >>> 8)) >>> 0;
    return u & 0x7fffffff;
  }

  scope.onmessage = (event) => {
    const message = event.data;
    if (!message || message.type !== "scan") return;
    const obs = message.obs;
    let scanned = 0;
    let sinceReport = 0;
    for (let seed = message.start; seed < message.end; seed++) {
      let current = seed;
      let matches = true;
      for (const item of obs) {
        if (rollGrownMask(current, item) !== item.grownMask) {
          matches = false;
          break;
        }
        current = stepSeed(current);
      }
      if (matches) scope.postMessage({ type: "candidate", seed });
      scanned += 1;
      sinceReport += 1;
      if (sinceReport >= 1048576) {
        sinceReport = 0;
        scope.postMessage({ type: "progress", scanned });
      }
    }
    scope.postMessage({ type: "done", scanned });
  };
}

/** ワーカーとして起動するスクリプト全文（単一ファイル配布でも使えるよう文字列で持つ）。 */
export function seedScanWorkerSource(): string {
  return `(${seedScanWorkerMain.toString()})();`;
}

/** ワーカーを生成する。生成できない環境では null（呼び出し側はメインスレッドで探索する）。 */
export function createSeedScanWorker(): Worker | null {
  try {
    const blob = new Blob([seedScanWorkerSource()], { type: "text/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    return worker;
  } catch {
    return null;
  }
}
