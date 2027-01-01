// 使い方: node --test color/contrast.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { contrastRatio, checkPairs, parseHex } from "./contrast.mjs";

test("黒と白は 21:1", () => {
  assert.equal(contrastRatio("#000000", "#ffffff").toFixed(2), "21.00");
});

test("同じ色は 1:1", () => {
  assert.equal(contrastRatio("#777", "#777"), 1);
});

test("前景と背景を入れ替えても同じ比", () => {
  assert.equal(contrastRatio("#2563eb", "#ffffff"), contrastRatio("#ffffff", "#2563eb"));
});

test("#2563eb on 白 は約 5.17（文字に使える）", () => {
  assert.equal(contrastRatio("#2563eb", "#ffffff").toFixed(2), "5.17");
});

test("#767676 on 白 は 4.54 で文字の基準に合格、#777777 は不合格", () => {
  const [a, b] = checkPairs([
    { fg: "#767676", bg: "#ffffff" },
    { fg: "#777777", bg: "#ffffff" },
  ]);
  assert.equal(a.ok, true);
  assert.equal(b.ok, false);
});

test("切り捨てで比べる（4.499… は 4.5 にしない）", () => {
  // #777777 on 白 は 4.478…
  const [r] = checkPairs([{ fg: "#777777", bg: "#ffffff" }]);
  assert.equal(r.ratio, 4.47);
});

test("用途で基準が変わる（ui と large-text は 3）", () => {
  const [ui, text] = checkPairs([
    { fg: "#949494", bg: "#ffffff", use: "ui" },
    { fg: "#949494", bg: "#ffffff", use: "text" },
  ]);
  assert.equal(ui.min, 3);
  assert.equal(ui.ok, true);
  assert.equal(text.ok, false);
});

test("半透明の文字は背景に重ねてから計算する", () => {
  // 50% の黒を白に重ねると #808080 前後になる
  const r = contrastRatio("#00000080", "#ffffff");
  const gray = contrastRatio("#7f7f7f", "#ffffff");
  assert.ok(Math.abs(r - gray) < 0.05);
});

test("短縮形の #fff も読み取れる", () => {
  assert.deepEqual(parseHex("#fff"), [255, 255, 255, 1]);
});

test("不正な色はエラーにする", () => {
  assert.throws(() => parseHex("red"));
  assert.throws(() => contrastRatio("#000", "#ffffff80"));
});

test("知らない use はエラーにする", () => {
  assert.throws(() => checkPairs([{ fg: "#000", bg: "#fff", use: "title" }]));
});

test("min で基準を緩めることはできない（厳しくすることはできる）", () => {
  assert.throws(() => checkPairs([{ fg: "#949494", bg: "#ffffff", use: "text", min: 3 }]));
  assert.throws(() => checkPairs([{ fg: "#000", bg: "#fff", min: "4.6" }]));
  assert.equal(checkPairs([{ fg: "#767676", bg: "#ffffff", min: 4.6 }])[0].ok, false);
});

test("コマンドは、シンボリックリンクを通しても色の組み合わせを検査する", () => {
  const dir = mkdtempSync(join(tmpdir(), "contrast-"));
  try {
    const pairs = [{ name: "薄い字", fg: "#999999", bg: "#ffffff", use: "text" }];
    writeFileSync(join(dir, "pairs.json"), JSON.stringify({ pairs }));
    symlinkSync(fileURLToPath(new URL(".", import.meta.url)), join(dir, "color"));
    const run = (path) => spawnSync(process.execPath, [path, join(dir, "pairs.json")]).status;
    assert.equal(run(fileURLToPath(new URL("./contrast.mjs", import.meta.url))), 1);
    assert.equal(run(join(dir, "color/contrast.mjs")), 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
