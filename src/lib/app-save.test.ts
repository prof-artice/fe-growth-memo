import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { INITIAL_APP, isAppSaveShape, sanitizeAppSave } from "./app-save.ts";
import { emptyGrowth } from "./growth.ts";

describe("sanitizeAppSave", () => {
  it("旧形式（主人公分離前）のデータはカイ編として扱う", () => {
    const legacy = {
      active: "ムウ",
      records: { ムウ: [emptyGrowth()] },
      bases: { ムウ: 5 },
      extras: [],
      order: [],
      stats: {},
      classes: {},
      mounts: {},
      part3: true,
      settings: { showSeedValues: true, autoScrollSearch: false },
    };
    const app = sanitizeAppSave(legacy);
    assert.equal(app.protagonist, "kai");
    assert.equal(app.slots.kai.active, "ムウ");
    assert.equal(app.slots.kai.records["ムウ"].length, 1);
    assert.equal(app.slots.kai.bases["ムウ"], 5);
    assert.equal(app.slots.kai.part3, true);
    // 他の主人公は空
    assert.deepEqual(app.slots.dietrich.records, {});
    assert.deepEqual(app.slots.theodora.records, {});
    assert.deepEqual(app.slots.leda.records, {});
    // 設定は共通設定へ引き継ぐ
    assert.equal(app.settings.showSeedValues, true);
    assert.equal(app.settings.autoScrollSearch, false);
    // スロット側に設定は残さない
    assert.equal(app.slots.kai.settings, undefined);
  });

  it("新形式は主人公ごとに保持し、選択中の主人公も復元する", () => {
    const app = sanitizeAppSave({
      protagonist: "leda",
      slots: {
        kai: { active: "カイ", records: { カイ: [emptyGrowth()] } },
        leda: { active: "レダ", records: { レダ: [emptyGrowth(), emptyGrowth()] } },
      },
      settings: { showSeedOps: true },
    });
    assert.equal(app.protagonist, "leda");
    assert.equal(app.slots.kai.records["カイ"].length, 1);
    assert.equal(app.slots.leda.records["レダ"].length, 2);
    assert.deepEqual(app.slots.dietrich.records, {});
    assert.equal(app.settings.showSeedOps, true);
    assert.equal(app.settings.autoScrollSearch, true);
  });

  it("不正な主人公IDはカイにフォールバックする", () => {
    const app = sanitizeAppSave({ protagonist: "nobody", slots: {} });
    assert.equal(app.protagonist, "kai");
  });

  it("空・不正な入力でも初期状態になる", () => {
    for (const value of [null, undefined, 42, "text", {}]) {
      const app = sanitizeAppSave(value);
      assert.equal(app.protagonist, "kai");
      assert.deepEqual(app.slots.kai.records, {});
      assert.equal(app.settings.autoScrollSearch, true);
    }
  });

  it("INITIAL_APP は全主人公分が空でカイ選択", () => {
    assert.equal(INITIAL_APP.protagonist, "kai");
    for (const id of ["kai", "dietrich", "theodora", "leda"] as const) {
      assert.deepEqual(INITIAL_APP.slots[id].records, {});
    }
  });
});

describe("isAppSaveShape", () => {
  it("slots を持つものだけ新形式と判定する", () => {
    assert.equal(isAppSaveShape({ slots: {} }), true);
    assert.equal(isAppSaveShape({ records: {} }), false);
    assert.equal(isAppSaveShape({ slots: null }), false);
    assert.equal(isAppSaveShape(null), false);
    assert.equal(isAppSaveShape("slots"), false);
  });
});
