#!/usr/bin/env node
// 色の組み合わせのコントラスト比を WCAG 2.2 の式で計算し、基準を満たさない組み合わせがあれば失敗する。
// 使い方: node color/contrast.mjs <色の組み合わせ.json>
// JSON の形式: { "pairs": [{ "name": "本文", "fg": "#474445", "bg": "#edeaeb", "use": "text", "min": 4.6 }] }
// use は text（4.5）・large-text（3）・ui（3）。min は、より厳しい基準にするときだけ指定する

import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const color = createRequire(import.meta.url)("./color.js");

// 用途ごとの最低のコントラスト比（WCAG 2.2 AA）
export const THRESHOLDS = {
  text: 4.5, // 1.4.3 通常の文字
  "large-text": 3, // 1.4.3 大きい文字（18pt=24px 以上、または太字 14pt≒18.66px 以上）
  ui: 3, // 1.4.11 ボタンの枠・アイコン・フォーカスの輪郭など
};

// "#rgb" "#rgba" "#rrggbb" "#rrggbbaa" を [r, g, b, a]（r,g,b は 0〜255、a は 0〜1）に変換する
export function parseHex(hex) {
  const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(hex).trim());
  if (!m) throw new Error(`色の形式が正しくありません: ${hex}（#rrggbb の形式で指定してください）`);
  let h = m[1];
  if (h.length <= 4) h = [...h].map((c) => c + c).join("");
  const n = (i) => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}

// 半透明の前景色を、不透明な背景色に重ねた色を求める
export function composite(fg, bg) {
  const a = fg[3];
  return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)).concat(1);
}

export const luminance = ([r, g, b]) => color.luminance([r / 255, g / 255, b / 255]);

export function contrastRatio(fgHex, bgHex) {
  const bg = parseHex(bgHex);
  if (bg[3] !== 1) throw new Error(`背景色は不透明にしてください: ${bgHex}`);
  return color.ratioOf(luminance(composite(parseHex(fgHex), bg)), luminance(bg));
}

// 1 組ずつ検査して結果を返す。コントラスト比は小数第 2 位までに切り捨ててから比較する（4.499 を 4.5 と見なさない）
export function checkPairs(pairs) {
  return pairs.map((p) => {
    const use = p.use ?? "text";
    const base = THRESHOLDS[use];
    if (base === undefined)
      throw new Error(`use の値が正しくありません: ${use}（text / large-text / ui）`);
    const min = p.min ?? base;
    // min で基準を緩めると、AA を満たさない色が合格になるため、エラーにする
    if (typeof min !== "number" || !(min >= base))
      throw new Error(`min は ${base} 以上にしてください: ${p.name ?? p.fg}（min: ${min}）`);
    const ratio = Math.floor(contrastRatio(p.fg, p.bg) * 100) / 100;
    return { name: p.name ?? `${p.fg} on ${p.bg}`, use, ratio, min, ok: ratio >= min };
  });
}

function main(argv) {
  const file = argv[2];
  if (!file) {
    console.error("使い方: node color/contrast.mjs <色の組み合わせ.json>");
    return 2;
  }
  const { pairs } = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(pairs) || pairs.length === 0) {
    console.error("pairs がありません");
    return 2;
  }
  const results = checkPairs(pairs);
  for (const r of results) {
    console.log(
      `${r.ok ? "OK  " : "NG  "} ${r.ratio.toFixed(2)} (>= ${r.min})  ${r.use}  ${r.name}`,
    );
  }
  const ng = results.filter((r) => !r.ok).length;
  console.log(
    ng === 0
      ? `すべて基準を満たしています（${results.length} 組）`
      : `${ng} 組が基準を満たしていません`,
  );
  return ng === 0 ? 0 : 1;
}

// シンボリックリンク経由で実行されたときも、検査を行う
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv);
}
