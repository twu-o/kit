// 使い方: node --test scripts/tokens.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { makePairs, makeTables } from "./contrast.mjs";
import { makeTokens, step } from "./tokens.mjs";

const tokens = makeTokens();

test("長さと時間は、2^k と 3×2^k が交互に並ぶ", () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 20].map(step), [2, 3, 4, 6, 8, 12, 16, 1024]);
});

test("余白と高さが docs/foundations.md の表と同じ", () => {
  const { normal, relaxed, presentation } = tokens.density;
  assert.deepEqual(Object.values(normal.space), [4, 4, 8, 12, 16, 24, 32, 48]);
  assert.deepEqual(Object.values(relaxed.space), [4, 8, 12, 16, 24, 32, 48, 64]);
  assert.deepEqual(Object.values(presentation.space), [8, 12, 16, 24, 32, 48, 64, 96]);
  assert.deepEqual(Object.values(presentation.control), [48, 64, 96]);
});

test("テーマは 5 つで、どれもライトモードとダークモードの色の名前が一致している", () => {
  assert.deepEqual(Object.keys(tokens.themes), ["enamel", "clay", "graphite", "vinyl", "proto"]);
  for (const theme of Object.values(tokens.themes)) {
    assert.deepEqual(Object.keys(theme.light).sort(), Object.keys(theme.dark).sort(), theme.name);
    for (const color of Object.values({ ...theme.light, ...theme.dark, ...theme.all }))
      assert.match(color, /^#([0-9a-f]{3}|[0-9a-f]{6})$/, theme.name);
  }
});

test("表と色の組み合わせに、計算できない色がない", () => {
  const { read, shapes } = makeTables();
  assert.doesNotMatch(read + shapes, /NaN|undefined/);
  for (const { name, fg, bg } of makePairs().pairs) assert.ok(fg && bg, name);
});
