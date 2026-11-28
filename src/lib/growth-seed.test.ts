import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  advanceSeed,
  applySeedAt,
  effectiveGrowthRates,
  formatSeed,
  guaranteedStatCount,
  nextRecordSeed,
  parseSeed,
  predictGrowth,
  rechainedAfterSkip,
  rollLevelUp,
  stepSeed,
} from "./growth-seed.ts";
import { emptyGrowth, type Growth } from "./growth.ts";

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
    assert.equal(guaranteedStatCount("イシュマール"), 0);
    assert.equal(guaranteedStatCount("アウロラ"), null);
    assert.equal(effectiveGrowthRates("アウロラ", "平民"), null);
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

  it("shifts seeds one step earlier after a skip", () => {
    const s0 = formatSeed(0);
    const s1 = formatSeed(stepSeed(0));
    const s2 = formatSeed(stepSeed(stepSeed(0)));
    const rows = rowsWithSeeds([s0, s1, s2]);
    const removed = rows[1];
    const after = rechainedAfterSkip([rows[0]!, rows[2]!], removed, 1);
    assert.equal(after[0]?.seed, s0);
    assert.equal(after[1]?.seed, s1);
  });

  it("predicts grown stats for a stored seed", () => {
    const predicted = predictGrowth(formatSeed(0), "カイ", "平民");
    assert.notEqual(predicted, null);
    assert.equal(predictGrowth(undefined, "カイ", "平民"), null);
    assert.equal(predictGrowth(formatSeed(0), "アウロラ", "平民"), null);
  });
});
