import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SEED_STAT_ORDER,
  advanceSeed,
  animalBonusRates,
  applyClassChange,
  applySeedAt,
  candidateClassNames,
  classRecommendations,
  effectiveGrowthRates,
  formatSeed,
  guaranteedStatCount,
  nextRecordSeed,
  parseSeed,
  predictGrowth,
  skippedRecord,
  applyMountChange,
  removeSeedAt,
  rollLevelUp,
  seedFromPrevious,
  matchObservations,
  scanSeedCandidates,
  prepareObservations,
  predictGrowthDetailed,
  skipSeedAt,
  stepSeed,
  type SeedObservation,
} from "./growth-seed.ts";
import { emptyGrowth, sanitizeGrowth, type Growth } from "./growth.ts";
import { seedScanWorkerSource, serializePrepared, type SeedScanEvent } from "./seed-scan-worker.ts";

function mask(gains: number[]): string {
  return gains.map((gain) => (gain > 0 ? "1" : "0")).join("");
}

describe("stepSeed", () => {
  it("matches the solver's documented values", () => {
    assert.equal(stepSeed(0), 1900725608);
    assert.equal(stepSeed(123456789), 286067900);
    assert.equal(advanceSeed(0, 1), 1900725608);
  });

  it("round-trips through hex text", () => {
    assert.equal(formatSeed(0x1a2b3c4d), "1A2B3C4D");
    assert.equal(parseSeed("1A2B3C4D"), 0x1a2b3c4d);
    assert.equal(parseSeed("1a2b3c4d"), 0x1a2b3c4d);
    assert.equal(parseSeed("123"), null);
    assert.equal(parseSeed("XYZ12345"), null);
    assert.equal(parseSeed(undefined), null);
  });
});

describe("rollLevelUp (solver test vectors)", () => {
  it("rerolls the whole set until the guarantee is met", () => {
    const { gains, nextSeed } = rollLevelUp(0, [30, 40, 50, 0, 0, 0, 0, 0, 0], 2);
    assert.equal(mask(gains), "110000000");
    assert.equal(nextSeed, 1900725608);
  });

  it("fills by weighted draw after four failed sets", () => {
    const { gains } = rollLevelUp(0, [1, 2, 0, 0, 0, 0, 0, 0, 0], 1);
    assert.equal(mask(gains), "010000000");
  });

  it("honours the guarantee count", () => {
    assert.equal(mask(rollLevelUp(123456789, [1, 2, 3, 0, 0, 0, 0, 0, 0], 2).gains), "011000000");
    assert.equal(mask(rollLevelUp(123456789, [1, 2, 3, 0, 0, 0, 0, 0, 0], 0).gains), "000000000");
  });

  it("chains six consecutive levels", () => {
    const expected = ["101011100", "000001001", "001001001", "001110111", "100010100", "000111001"];
    let seed = 123456789;
    for (const want of expected) {
      const { gains, nextSeed } = rollLevelUp(seed, [50, 50, 50, 50, 50, 50, 50, 50, 50], 1);
      assert.equal(mask(gains), want);
      seed = nextSeed;
    }
  });

  it("accepts the maximum seed", () => {
    const { gains, nextSeed } = rollLevelUp(0xffffffff, [50, 50, 50, 50, 50, 50, 50, 50, 50], 1);
    assert.equal(mask(gains), "001011001");
    assert.equal(nextSeed, 37784296);
  });
});

describe("growth rate catalog", () => {
  it("maps personal and class rates onto StatIds", () => {
    const kai = effectiveGrowthRates("カイ", "平民");
    assert.deepEqual(kai, {
      hp: 45,
      str: 45,
      mag: 40,
      spd: 45,
      skl: 45,
      def: 35,
      res: 35,
      lck: 40,
      cha: 40,
    });
    const kaiSwordsman = effectiveGrowthRates("カイ", "剣士");
    assert.deepEqual(kaiSwordsman, {
      hp: 55,
      str: 45,
      mag: 40,
      spd: 60,
      skl: 55,
      def: 35,
      res: 35,
      lck: 45,
      cha: 45,
    });
  });

  it("clamps negative class modifiers at zero and reports guarantee flags", () => {
    const rates = effectiveGrowthRates("ゴライアス", "ドルイド");
    assert.equal(rates?.mag, 35);
    assert.equal(guaranteedStatCount("カイ"), 2);
    // アンナ（実測値で登録）: 平民時の実効成長率が個人成長率と一致する
    assert.deepEqual(effectiveGrowthRates("アンナ", "平民"), {
      hp: 35, str: 35, mag: 35, spd: 40, skl: 40, def: 30, res: 35, lck: 50, cha: 35,
    });
    assert.equal(guaranteedStatCount("アンナ"), 2);
    assert.equal(guaranteedStatCount("イシュマール"), 0);
    assert.equal(guaranteedStatCount("名簿外キャラ"), null);
    assert.equal(effectiveGrowthRates("名簿外キャラ", "平民"), null);
  });
});

describe("seed chaining on records", () => {
  function rowsWithSeeds(seeds: (string | undefined)[]): Growth[] {
    return seeds.map((seed) => ({ ...emptyGrowth(), ...(seed ? { seed } : {}) }));
  }

  it("derives the next record seed from the last one", () => {
    const rows = rowsWithSeeds([formatSeed(0)]);
    assert.equal(nextRecordSeed(rows), formatSeed(1900725608));
    assert.equal(nextRecordSeed(rowsWithSeeds([undefined])), null);
    assert.equal(nextRecordSeed([]), null);
  });

  it("recalculates following seeds after an edit", () => {
    const rows = rowsWithSeeds([formatSeed(0), formatSeed(1900725608), "DEADBEEF"]);
    const next = applySeedAt(rows, 1, formatSeed(123456789));
    assert.equal(next[0]?.seed, formatSeed(0));
    assert.equal(next[1]?.seed, formatSeed(123456789));
    assert.equal(next[2]?.seed, formatSeed(286067900));
  });

  it("keeps following seeds as they are after a skip", () => {
    const s0 = formatSeed(0);
    const s1 = formatSeed(stepSeed(0));
    const s2 = formatSeed(stepSeed(stepSeed(0)));
    const rows = rowsWithSeeds([s0, s1, s2]);
    const after = skippedRecord(rows, 1);
    assert.equal(after.length, 2);
    assert.equal(after[0]?.seed, s0);
    // スキップした回の Seed（s1）は飛ばされ、次の回は元の s2 のまま
    assert.equal(after[1]?.seed, s2);
  });

  it("fixes the derived seed of the following record before a skip", () => {
    const s0 = formatSeed(0);
    const s1 = formatSeed(stepSeed(0));
    const s2 = formatSeed(stepSeed(stepSeed(0)));
    const rows = rowsWithSeeds([s0, s1, undefined]);
    const after = skippedRecord(rows, 1);
    assert.equal(after.length, 2);
    assert.equal(after[1]?.seed, s2);
  });

  it("predicts grown stats for a stored seed", () => {
    const predicted = predictGrowth(formatSeed(0), "カイ", "平民");
    assert.notEqual(predicted, null);
    assert.equal(predictGrowth(undefined, "カイ", "平民"), null);
    assert.equal(predictGrowth(formatSeed(0), "名簿外キャラ", "平民"), null);
  });
});

describe("skill and animal bonuses (solver master data)", () => {
  const inOrder = (unit: string, cls: string, options?: Parameters<typeof effectiveGrowthRates>[2]) => {
    const rates = effectiveGrowthRates(unit, cls, options);
    assert.ok(rates);
    return SEED_STAT_ORDER.map((id) => rates[id]);
  };

  it("applies the charioteer's path by level for 戦車兵", () => {
    assert.deepEqual(inOrder("ムウ", "戦車兵"), [60, 55, 20, 65, 45, 35, 50, 30, 50]);
    assert.deepEqual(inOrder("ムウ", "戦車兵", { level: 34 }), [60, 55, 20, 65, 45, 35, 50, 30, 50]);
    // 補正はレベルアップ前のレベルが基準：到達35ではまだ効かず、36から第1段階
    assert.deepEqual(inOrder("ムウ", "戦車兵", { level: 35 }), [60, 55, 20, 65, 45, 35, 50, 30, 50]);
    assert.deepEqual(inOrder("ムウ", "戦車兵", { level: 36 }), [70, 60, 25, 70, 50, 35, 60, 30, 55]);
    assert.deepEqual(inOrder("ムウ", "戦車兵", { level: 45 }), [70, 60, 25, 70, 50, 35, 60, 30, 55]);
    assert.deepEqual(inOrder("ムウ", "戦車兵", { level: 46 }), [70, 70, 25, 75, 50, 40, 70, 35, 60]);
  });

  it("applies the elephant rider's path at level 45 for 戦象兵", () => {
    assert.deepEqual(inOrder("ムウ", "戦象兵"), [70, 60, 20, 70, 40, 35, 55, 25, 50]);
    assert.deepEqual(inOrder("ムウ", "戦象兵", { level: 45 }), [70, 60, 20, 70, 40, 35, 55, 25, 50]);
    assert.deepEqual(inOrder("ムウ", "戦象兵", { level: 46 }), [80, 70, 20, 80, 40, 35, 65, 35, 50]);
  });

  it("doubles the animal bonus for 戦車兵 and ignores mismatched animals", () => {
    // 黒馬の親密度5は HP+5 力+5 技+5 速さ+10。戦車兵は係数2倍。
    assert.deepEqual(inOrder("カイ", "戦車兵", { mount: { animal: "黒馬", affection: 5 } }), [
      65, 60, 35, 70, 60, 45, 45, 35, 50,
    ]);
    assert.deepEqual(
      inOrder("カイ", "戦車兵", { mount: { animal: "サラミス戦象", affection: 5 } }),
      inOrder("カイ", "戦車兵"),
    );
    assert.deepEqual(
      inOrder("カイ", "平民", { mount: { animal: "黒馬", affection: 5 } }),
      inOrder("カイ", "平民"),
    );
  });
});

describe("class recommendations", () => {
  it("limits candidates by level band", () => {
    assert.deepEqual(candidateClassNames(5), ["平民"]);
    assert.equal(candidateClassNames(6).length, 6);
    assert.equal(candidateClassNames(20).length, 6);
    assert.equal(candidateClassNames(21).length, 18);
    assert.equal(candidateClassNames(34).length, 18);
    assert.equal(candidateClassNames(35).length, 35);
    assert.equal(candidateClassNames(45).length, 35);
    assert.equal(candidateClassNames(46).length, 51);
    assert.ok(!candidateClassNames(46).includes("ザ・ブレイド"));
    // 神将は設定ONなら、レベルに関わらず候補に入る
    assert.equal(candidateClassNames(46, true).length, 59);
    assert.ok(candidateClassNames(46, true).includes("ザ・ブレイド"));
    assert.ok(candidateClassNames(45, true).includes("ザ・ブレイド"));
    assert.ok(candidateClassNames(10, true).includes("ザ・ブレイド"));
    assert.ok(candidateClassNames(5, true).includes("ザ・ブレイド"));
  });

  it("recommends only classes that grow more stats than the current one", () => {
    const recs = classRecommendations("12345678", "カイ", "平民", 10, null);
    assert.deepEqual(
      recs.map((rec) => rec.className),
      ["飛駝兵", "猟兵", "呪い師"],
    );
    assert.ok(recs.every((rec) => rec.count === 6));
    assert.deepEqual(classRecommendations("00000001", "カイ", "平民", 10, null), []);
  });

  it("adds mount variants (affection 5) only when they change the grown stats", () => {
    const recs = classRecommendations("12345678", "カイ", "平民", 10, null);
    const camel = recs.find((rec) => rec.className === "飛駝兵");
    assert.ok(camel);
    // 動物で7種に増えるため、先頭に並ぶ
    assert.equal(camel.maxCount, 7);
    assert.deepEqual(
      camel.variants.map((variant) => variant.mount?.animal ?? null),
      [null, "マジニウス", "黒羽のマジニウス"],
    );
    assert.ok(camel.variants.every((variant) => variant.mount === null || variant.mount.affection === 5));
    // 差分がない兵種は無しのバリアントだけ
    const hunter = recs.find((rec) => rec.className === "猟兵");
    assert.ok(hunter);
    assert.equal(hunter.variants.length, 1);
    assert.equal(hunter.maxCount, 6);
  });
});

describe("class recommendations with priorities and mount sorting", () => {
  it("sorts animal variants by grown count, most first", () => {
    const recs = classRecommendations("6DF7DE06", "カイ", "平民", 6, null);
    const camel = recs.find((rec) => rec.className === "飛駝兵");
    assert.ok(camel);
    assert.deepEqual(
      camel.variants.map((variant) => [variant.mount?.animal ?? null, variant.count]),
      [
        [null, 3],
        ["野生のオルニウス", 4],
        ["マジニウス", 4],
        ["白羽のオルニウス", 2],
      ],
    );
  });

  it("includes a mount switch of the current class when an animal grows more", () => {
    const recs = classRecommendations("12345678", "カイ", "戦車兵", 10, null);
    const sw = recs.find((rec) => rec.mountSwitch);
    assert.ok(sw);
    assert.equal(sw.className, "戦車兵");
    assert.equal(sw.count, 5);
    assert.equal(sw.maxCount, 6);
    assert.equal(sw.variants[0]?.mount, null);
    assert.ok(sw.variants.slice(1).every((variant) => variant.mount && variant.count === 6));
    // すでに最良の動物に乗っていれば、乗り換え候補は出ない
    const mounted = classRecommendations("12345678", "カイ", "戦車兵", 10, { animal: "黒馬", affection: 5 });
    assert.ok(!mounted.some((rec) => rec.mountSwitch));
  });

  it("excludes animals unavailable for the protagonist/part from variants", () => {
    // 飛駝兵のバリアントはオルニウス（カイ編または第三部でのみ選択可能）
    const kai = classRecommendations("12345678", "カイ", "平民", 10, null, undefined, false, {
      kaiRoute: true,
      part3: false,
    });
    assert.deepEqual(
      kai.find((rec) => rec.className === "飛駝兵")?.variants.map((variant) => variant.mount?.animal ?? null),
      [null, "マジニウス", "黒羽のマジニウス"],
    );
    const other = classRecommendations("12345678", "カイ", "平民", 10, null, undefined, false, {
      kaiRoute: false,
      part3: false,
    });
    const camel = other.find((rec) => rec.className === "飛駝兵");
    assert.ok(camel);
    assert.deepEqual(
      camel.variants.map((variant) => variant.mount?.animal ?? null),
      [null],
    );
    assert.equal(camel.maxCount, 6);
    // 第三部ならカイ編以外でも候補に出る
    const part3 = classRecommendations("12345678", "カイ", "平民", 10, null, undefined, false, {
      kaiRoute: false,
      part3: true,
    });
    assert.deepEqual(
      part3.find((rec) => rec.className === "飛駝兵")?.variants.map((variant) => variant.mount?.animal ?? null),
      [null, "マジニウス", "黒羽のマジニウス"],
    );
  });

  it("recommends a class that beats the current one on priority stats alone", () => {
    const without = classRecommendations("538453DF", "カイ", "平民", 6, null);
    assert.ok(!without.some((rec) => rec.className === "呪い師"));
    const withPrio = classRecommendations("538453DF", "カイ", "平民", 6, null, ["res"]);
    const shaman = withPrio.find((rec) => rec.className === "呪い師");
    assert.ok(shaman);
    assert.equal(shaman.maxCount, 2);
    assert.equal(shaman.maxPriorityCount, 1);
  });
});

describe("skipSeedAt", () => {
  it("removes one seed and shifts the following seeds forward", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), seed: "00000000" },
      { ...emptyGrowth(), seed: formatSeed(stepSeed(0)) },
      { ...emptyGrowth(), seed: formatSeed(advanceSeed(0, 2)) },
    ];
    const skipped = skipSeedAt(rows, 0);
    assert.equal(skipped[0]?.seed, formatSeed(stepSeed(0)));
    assert.equal(skipped[1]?.seed, formatSeed(advanceSeed(0, 2)));
    assert.equal(skipped[2]?.seed, undefined);
    const skippedMiddle = skipSeedAt(rows, 1);
    assert.equal(skippedMiddle[0]?.seed, "00000000");
    assert.equal(skippedMiddle[1]?.seed, formatSeed(advanceSeed(0, 2)));
    assert.equal(skippedMiddle[2]?.seed, undefined);
    // 元の並びは変更しない
    assert.equal(rows[0]?.seed, "00000000");
  });
});

describe("recorded class name", () => {
  it("keeps className through sanitizeGrowth and drops invalid values", () => {
    const kept = sanitizeGrowth({ ...emptyGrowth(), className: "戦車兵" });
    assert.equal(kept?.className, "戦車兵");
    const dropped = sanitizeGrowth({ ...emptyGrowth(), className: "" });
    assert.equal(dropped?.className, undefined);
    const legacy = sanitizeGrowth({ ...emptyGrowth() });
    assert.equal(legacy?.className, undefined);
  });

  it("predicts with the recorded class, falling back to 平民 when unset", () => {
    const withClass = predictGrowth("12345678", "ムウ", "戦車兵", { level: 46 });
    const legacy = predictGrowth("12345678", "ムウ", "平民");
    assert.ok(withClass && legacy);
    assert.notDeepEqual(withClass, legacy);
  });
});

describe("recorded mount snapshot", () => {
  it("keeps a valid mount through sanitizeGrowth and clamps affection", () => {
    const kept = sanitizeGrowth({ ...emptyGrowth(), mount: { animal: "黒馬", affection: 7 } });
    assert.deepEqual(kept?.mount, { animal: "黒馬", affection: 5 });
    const dropped = sanitizeGrowth({ ...emptyGrowth(), mount: { animal: "黒馬", affection: "5" } });
    assert.equal(dropped?.mount, undefined);
    const legacy = sanitizeGrowth({ ...emptyGrowth() });
    assert.equal(legacy?.mount, undefined);
  });

  it("predicts with the recorded mount snapshot", () => {
    const withMount = predictGrowth("0BADF00D", "カイ", "軽騎兵", { mount: { animal: "黒馬", affection: 5 } });
    const without = predictGrowth("0BADF00D", "カイ", "軽騎兵");
    assert.ok(withMount && without);
    assert.notDeepEqual(withMount, without);
  });
});

describe("applyClassChange", () => {
  it("changes only the edited record when it is confirmed", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), confirmed: true, className: "闘士" },
      { ...emptyGrowth(), confirmed: true, className: "闘士" },
      { ...emptyGrowth(), className: "呪い師" },
    ];
    const changed = applyClassChange(rows, 1, "剣士");
    assert.deepEqual(
      changed.map((row) => row.className),
      ["闘士", "剣士", "呪い師"],
    );
  });

  it("changes the edited record and all later records when it is unconfirmed", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), confirmed: true, className: "闘士" },
      { ...emptyGrowth(), className: "闘士" },
      { ...emptyGrowth(), className: "呪い師" },
      { ...emptyGrowth(), className: "兵士" },
    ];
    const changed = applyClassChange(rows, 1, "剣士");
    assert.deepEqual(
      changed.map((row) => row.className),
      ["闘士", "剣士", "剣士", "剣士"],
    );
    // 元の並びは変更しない
    assert.equal(rows[1]?.className, "闘士");
  });

  it("propagates the edited record's mount to later records when it fits the new class", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), confirmed: true, className: "闘士" },
      { ...emptyGrowth(), className: "闘士", mount: { animal: "黒馬", affection: 3 } },
      { ...emptyGrowth(), className: "呪い師", mount: { animal: "野生のペガサス", affection: 1 } },
    ];
    const changed = applyClassChange(rows, 1, "戦車兵", { animal: "黒馬", affection: 3 });
    assert.deepEqual(
      changed.map((row) => row.mount),
      [undefined, { animal: "黒馬", affection: 3 }, { animal: "黒馬", affection: 3 }],
    );
  });

  it("clears mounts that cannot ride the new class", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), className: "闘士", mount: { animal: "黒馬", affection: 3 } },
      { ...emptyGrowth(), className: "呪い師", mount: { animal: "黒馬", affection: 5 } },
    ];
    const changed = applyClassChange(rows, 0, "天翼兵", { animal: "黒馬", affection: 3 });
    assert.deepEqual(
      changed.map((row) => row.mount),
      [undefined, undefined],
    );
  });

  it("keeps compatible mounts when the edited record has no mount", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), className: "闘士" },
      { ...emptyGrowth(), className: "呪い師", mount: { animal: "野生のペガサス", affection: 2 } },
      { ...emptyGrowth(), className: "兵士", mount: { animal: "黒馬", affection: 2 } },
    ];
    const changed = applyClassChange(rows, 0, "天翼兵", null);
    assert.deepEqual(
      changed.map((row) => row.mount),
      [undefined, { animal: "野生のペガサス", affection: 2 }, undefined],
    );
  });
});

describe("applyMountChange", () => {
  it("propagates the mount to later unconfirmed records whose class can ride it", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), confirmed: true, className: "戦車兵", mount: { animal: "野生のペガサス", affection: 1 } },
      { ...emptyGrowth(), className: "戦車兵" },
      { ...emptyGrowth(), className: "戦車兵", mount: { animal: "黒馬", affection: 1 } },
      { ...emptyGrowth(), className: "天翼兵", mount: { animal: "野生のペガサス", affection: 2 } },
      { ...emptyGrowth(), confirmed: true, className: "戦車兵" },
    ];
    const changed = applyMountChange(rows, 1, { animal: "黒馬", affection: 3 });
    assert.deepEqual(
      changed.map((row) => row.mount),
      [
        { animal: "野生のペガサス", affection: 1 },
        { animal: "黒馬", affection: 3 },
        { animal: "黒馬", affection: 3 },
        { animal: "野生のペガサス", affection: 2 },
        undefined,
      ],
    );
  });

  it("removes mounts from later unconfirmed records when the mount is cleared", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), className: "戦車兵", mount: { animal: "黒馬", affection: 3 } },
      { ...emptyGrowth(), className: "戦車兵", mount: { animal: "黒馬", affection: 5 } },
      { ...emptyGrowth(), confirmed: true, className: "戦車兵", mount: { animal: "黒馬", affection: 5 } },
    ];
    const changed = applyMountChange(rows, 0, null);
    assert.deepEqual(
      changed.map((row) => row.mount),
      [undefined, undefined, { animal: "黒馬", affection: 5 }],
    );
  });

  it("changes only the edited record when it is confirmed", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), confirmed: true, className: "戦車兵" },
      { ...emptyGrowth(), className: "戦車兵" },
    ];
    const changed = applyMountChange(rows, 0, { animal: "黒馬", affection: 2 });
    assert.deepEqual(
      changed.map((row) => row.mount),
      [{ animal: "黒馬", affection: 2 }, undefined],
    );
  });
});

describe("pegasus classes", () => {
  it("applies pegasus bonuses for 天翼兵 and 聖天翼兵", () => {
    // 野生のペガサス 親密度5: 速さ+15, 魔防+10
    assert.deepEqual(animalBonusRates("天翼兵", { animal: "野生のペガサス", affection: 5 }), {
      hp: 0, str: 0, mag: 0, spd: 15, skl: 0, def: 0, res: 10, lck: 0, cha: 0,
    });
    assert.deepEqual(animalBonusRates("聖天翼兵", { animal: "野生のペガサス", affection: 5 }), {
      hp: 0, str: 0, mag: 0, spd: 15, skl: 0, def: 0, res: 10, lck: 0, cha: 0,
    });
    // 種類が違う動物は補正なし（全能力0）
    assert.deepEqual(animalBonusRates("天翼兵", { animal: "黒馬", affection: 5 }), {
      hp: 0, str: 0, mag: 0, spd: 0, skl: 0, def: 0, res: 0, lck: 0, cha: 0,
    });
  });
});

describe("seedFromPrevious", () => {
  it("chains from the nearest recorded seed across unset records", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), seed: "00000000" },
      { ...emptyGrowth() },
      { ...emptyGrowth() },
    ];
    assert.equal(seedFromPrevious(rows, 1), formatSeed(stepSeed(0)));
    assert.equal(seedFromPrevious(rows, 2), formatSeed(advanceSeed(0, 2)));
    assert.equal(seedFromPrevious(rows, 3), formatSeed(advanceSeed(0, 3)));
    // 次の新規記録用も同じ連鎖になる
    assert.equal(nextRecordSeed(rows), formatSeed(advanceSeed(0, 3)));
  });

  it("returns null when no previous seed exists", () => {
    const rows: Growth[] = [{ ...emptyGrowth() }, { ...emptyGrowth(), seed: "00000001" }];
    assert.equal(seedFromPrevious(rows, 0), null);
    assert.equal(seedFromPrevious(rows, 1), null);
    assert.equal(nextRecordSeed([{ ...emptyGrowth() }]), null);
  });
});

describe("removeSeedAt", () => {
  it("removes only the target record's seed", () => {
    const rows: Growth[] = [
      { ...emptyGrowth(), seed: "00000000" },
      { ...emptyGrowth(), seed: formatSeed(stepSeed(0)) },
      { ...emptyGrowth(), seed: formatSeed(advanceSeed(0, 2)) },
    ];
    const removed = removeSeedAt(rows, 1);
    assert.equal(removed[0]?.seed, "00000000");
    assert.equal(removed[1]?.seed, undefined);
    assert.equal(removed[2]?.seed, formatSeed(advanceSeed(0, 2)));
    assert.equal(rows[1]?.seed, formatSeed(stepSeed(0)));
  });
});

describe("seed growth values and part 3", () => {
  it("reports the rolled value for each drawn stat", () => {
    const detailed = predictGrowthDetailed("71FDF57B", "ムウ", "平民");
    assert.ok(detailed);
    // 端数がある能力は 0〜99 の抽選値、端数なし（魅力40は端数40→抽選あり／力50等も抽選あり）
    // ムウ平民: HP50 力50 魔力25 技50 速さ50 幸運30 守備40 魔防30 魅力40 → 全て端数あり
    const rates = effectiveGrowthRates("ムウ", "平民");
    assert.ok(rates);
    for (const id of SEED_STAT_ORDER) {
      const roll: number | null = detailed.rolls[id];
      assert.ok(roll !== null && roll >= 0 && roll <= 99, `${id} roll`);
      // 抽選値が実効成長率（100未満なので端数＝成長率）未満なら成長する
      assert.equal(detailed.grown[id], roll < rates[id]);
    }
  });

  it("part 3 removes the minimum guarantee", () => {
    assert.equal(guaranteedStatCount("ムウ"), 2);
    assert.equal(guaranteedStatCount("ムウ", true), 0);
    assert.equal(guaranteedStatCount("イシュマール"), 0);
    assert.equal(guaranteedStatCount("イシュマール", true), 0);
  });
});

describe("seed identification scan", () => {
  it("finds the seed that produced the observed growth pattern", () => {
    const rates = effectiveGrowthRates("ムウ", "平民");
    assert.ok(rates);
    const ratesInOrder = SEED_STAT_ORDER.map((id) => rates[id]);
    const startSeed = 0x71fdf57b;
    // 3レベル分の観測を、既知の Seed 連鎖から作る
    const observations: SeedObservation[] = [];
    let current = startSeed;
    for (let level = 0; level < 3; level++) {
      const { gains } = rollLevelUp(current, ratesInOrder, 2);
      let mask = 0;
      gains.forEach((gain, i) => {
        if (gain > 0) mask |= 1 << i;
      });
      observations.push({ ratesInOrder, target: 2, grownMask: mask });
      current = stepSeed(current);
    }
    const prepared = prepareObservations(observations);
    const found = scanSeedCandidates(prepared, startSeed - 5000, startSeed + 5000, 100);
    assert.ok(found.includes(startSeed), `expected ${startSeed} in ${found.join(",")}`);
    // 見つかった候補はすべて観測と一致する
    for (const candidate of found) assert.ok(matchObservations(candidate, prepared));
  });

  it("worker source finds the same candidates as the main scan", () => {
    const rates = effectiveGrowthRates("ムウ", "平民");
    assert.ok(rates);
    const ratesInOrder = SEED_STAT_ORDER.map((id) => rates[id]);
    const startSeed = 0x71fdf57b;
    const observations: SeedObservation[] = [];
    let current = startSeed;
    for (let level = 0; level < 3; level++) {
      const { gains } = rollLevelUp(current, ratesInOrder, 2);
      let mask = 0;
      gains.forEach((gain, i) => {
        if (gain > 0) mask |= 1 << i;
      });
      observations.push({ ratesInOrder, target: 2, grownMask: mask });
      current = stepSeed(current);
    }
    const prepared = prepareObservations(observations);
    const expected = scanSeedCandidates(prepared, startSeed - 5000, startSeed + 5000, 100);

    const posted: SeedScanEvent[] = [];
    const scope = globalThis as unknown as {
      onmessage: ((event: { data: unknown }) => void) | null;
      postMessage: (message: SeedScanEvent) => void;
    };
    scope.postMessage = (message) => {
      posted.push(message);
    };
    new Function(seedScanWorkerSource())();
    assert.equal(typeof scope.onmessage, "function");
    scope.onmessage?.({
      data: {
        type: "scan",
        obs: serializePrepared(prepared),
        start: startSeed - 5000,
        end: startSeed + 5000,
      },
    });
    const found = posted
      .filter((message): message is Extract<SeedScanEvent, { type: "candidate" }> => message.type === "candidate")
      .map((message) => message.seed);
    assert.deepEqual(found, expected);
    assert.ok(posted.some((message) => message.type === "done"));
  });

  it("returns nothing when the pattern cannot match", () => {
    // 成長率0の能力（9番目）が上がった観測は、どう引いても一致しない
    const ratesInOrder = [50, 50, 50, 50, 50, 50, 50, 50, 0];
    const prepared = prepareObservations([{ ratesInOrder, target: 2, grownMask: 0b100000000 }]);
    assert.deepEqual(scanSeedCandidates(prepared, 0, 200000, 100), []);
  });
});
