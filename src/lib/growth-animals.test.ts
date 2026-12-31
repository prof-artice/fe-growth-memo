import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ANIMALS, availableAnimalsOfType, isAnimalAvailable } from "./growth-animals.ts";

const PART3_ONLY = ["黒馬", "ロシナンの兄弟", "レッドファルコン", "レッドバウ", "ブラックバウ", "サラミス戦象"];
const ALWAYS = ["ロシナン", "ブーケパラス"];

function availableNames(options: { kaiRoute: boolean; part3: boolean }): string[] {
  return ANIMALS.filter((animal) => isAnimalAvailable(animal, options)).map((animal) => animal.name);
}

describe("animal availability", () => {
  it("第三部では全部選択できる", () => {
    assert.equal(availableNames({ kaiRoute: true, part3: true }).length, ANIMALS.length);
    assert.equal(availableNames({ kaiRoute: false, part3: true }).length, ANIMALS.length);
  });

  it("第三部なし＋カイ編では第三部限定の6頭だけ選択できない", () => {
    const names = availableNames({ kaiRoute: true, part3: false });
    assert.equal(names.length, ANIMALS.length - PART3_ONLY.length);
    for (const name of PART3_ONLY) assert.ok(!names.includes(name), name);
    for (const name of ALWAYS) assert.ok(names.includes(name), name);
  });

  it("第三部なし＋カイ編以外ではロシナンとブーケパラスのみ選択できる", () => {
    assert.deepEqual(availableNames({ kaiRoute: false, part3: false }).sort(), [...ALWAYS].sort());
  });

  it("availableAnimalsOfType は種類と条件の両方で絞る", () => {
    // 象はサラミス戦象のみで第三部限定
    assert.deepEqual(availableAnimalsOfType("Elephant", { kaiRoute: true, part3: false }), []);
    assert.deepEqual(
      availableAnimalsOfType("Elephant", { kaiRoute: false, part3: true }).map((animal) => animal.name),
      ["サラミス戦象"],
    );
    // カイ編以外・第三部なしの馬はロシナンのみ
    assert.deepEqual(
      availableAnimalsOfType("Horse", { kaiRoute: false, part3: false }).map((animal) => animal.name),
      ["ロシナン"],
    );
  });
});
