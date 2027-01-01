// 使い方: node --test color/color.test.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { THEMES, make, figma, contrast, oklch } = createRequire(import.meta.url)("./color.js");

for (const [key, theme] of Object.entries(THEMES))
  for (const mode of ["light", "dark"])
    test(`${key} ${mode}: コントラスト比の基準を満たす`, () => {
      const p = make(theme, { mode });
      const least = (name, ratio) => {
        for (const face of [p.canvas, p.surface, p.inset])
          assert.ok(contrast(p[name], face) >= ratio, `${name} ${p[name]} / ${face}`);
      };
      for (const name of ["strong", "ink", "soft", "sub", "link"]) least(name, 4.5);
      least("focus", 3);
      for (const color of p.code) assert.ok(contrast(color, p.inset) >= 4.5, `code ${color}`);
      const pairs = [
        [p.onAccent, p.accent],
        [p.onGood, p.good],
        [p.onBad, p.bad],
        [p.soft, p.select],
        [mode === "dark" ? p.strong : p.canvas, p.panel],
        [mode === "dark" ? p.strong : p.canvas, p.panelHover],
        [p.glow, p.screen],
        ...p.kinds.map((face, i) => [p.onKinds[i], face]),
      ];
      for (const [on, face] of pairs) assert.ok(contrast(on, face) >= 4.5, `${on} / ${face}`);
    });

test("状態の色が差し色と区別できる", () => {
  for (const theme of Object.values(THEMES)) {
    const p = make(theme);
    const gap = (a, b) => Math.abs(((oklch(a).h - oklch(b).h + 540) % 360) - 180);
    for (const color of [p.good, p.bad])
      assert.ok(gap(color, p.accent) >= 20, `${theme.name} ${color}`);
  }
});

test("Figma の変数の値が、どのテーマでもそろっている", () => {
  const names = Object.values(THEMES).map((theme) => Object.keys(figma(theme)).join());
  assert.equal(new Set(names).size, 1);
  for (const theme of Object.values(THEMES))
    for (const [name, color] of Object.entries(figma(theme)))
      assert.match(color, /^#[0-9a-f]{6}$/, name);
});
