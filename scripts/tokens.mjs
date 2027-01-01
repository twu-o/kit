// 色と数値を計算し、1 つの一覧（tokens.json の内容）にまとめる。
// 計算のルールは docs/foundations.md、色の式は color/color.js、Proto の色は plastic-ui/plastic-ui.css。
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ThemeColor = require("../color/color.js");
const { version } = require("../package.json");

// 長さと時間の数列: 2^k と 3×2^k
export const step = (n) => (2 + (n % 2)) * 2 ** (Math.floor(n / 2) - 1);

export const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const fill = (keys, make) => Object.fromEntries(keys.map((key) => [key, make(key)]));

const DENSITY = { normal: 0, relaxed: 1, presentation: 2 }; // 段をずらす数
const SHAPE = { square: 1 / 4, normal: 1, round: 2 }; // 丸みの強さ
const SIZE = { sm: 9, md: 10, lg: 11 }; // 部品の高さの段
const LINE = { caption: 24, body: 24, label: 24, h3: 32, h2: 40, h1: 48, number: 48, display: 64 };
const RATIO = {
  "Noto Sans JP": 0.898,
  "Zen Maru Gothic": 0.918,
  "M PLUS 1p": 0.92,
  "Dela Gothic One": 0.777,
};

const heights = (shift) => fill(Object.keys(SIZE), (size) => step(SIZE[size] + shift));
// 4 で割り切れない 6 だけは、4 にする
const space = (shift) =>
  fill(range(1, 8), (k) => (step(k + 3 + shift) === 6 ? 4 : step(k + 3 + shift)));

// { "light/bg/canvas": "#..." } を { light: { "bg/canvas": "#..." } } に変換する
function themeOf(theme) {
  const out = { name: theme.name, light: {}, dark: {}, all: {} };
  for (const [path, color] of Object.entries(ThemeColor.figma(theme))) {
    const cut = path.indexOf("/");
    out[path.slice(0, cut)][path.slice(cut + 1)] = color;
  }
  // 暗い面の上の文字。ライトモードでは地の色、ダークモードでは最も濃い文字の色
  out.light["inverse/fg"] = out.light["bg/canvas"];
  out.dark["inverse/fg"] = out.dark["text/strong"];
  const shadow = theme.name === "Enamel" ? 0.4 : 0.12;
  out.shadowOpacity = { light: shadow, dark: 0.5 };
  return out;
}

// Proto の色は CSS で定義しているので、CSS の変数から読み取る
function protoOf() {
  const css = readFileSync(new URL("../plastic-ui/plastic-ui.css", import.meta.url), "utf8");
  const colors = (selector) => {
    const from = css.indexOf(`\n${selector} {`);
    if (from < 0) throw new Error(`plastic-ui.css に ${selector} がありません`);
    const block = css.slice(from, css.indexOf("\n}", from));
    return Object.fromEntries(
      [...block.matchAll(/^ {2}--([\w-]+): (#[0-9a-f]{3,8});/gm)].map(([, name, color]) => [
        name,
        color,
      ]),
    );
  };
  const light = colors(":root");
  return { name: "Proto", light, dark: { ...light, ...colors(":root.dim") } };
}

export function makeTokens() {
  const names = Object.keys(ThemeColor.THEMES).filter((name) => name !== "proto");
  return {
    version,
    scale: range(2, 20).map(step),
    density: fill(Object.keys(DENSITY), (name) => ({
      space: space(DENSITY[name]),
      control: heights(DENSITY[name]),
    })),
    radius: fill(Object.keys(SHAPE), (name) => ({
      control: fill(Object.keys(SIZE), (size) => (step(SIZE[size]) / 4) * SHAPE[name]),
      box: 12 * SHAPE[name],
      surface: 32 * SHAPE[name],
    })),
    border: { width: 1, strong: 2, divider: 3 },
    text: { lineHeight: LINE, lineHeightToSize: 1 / 1.8, baseRatio: 0.898, fontRatio: RATIO },
    target: { min: 24, touch: 48 },
    breakpoint: { wide: 512, columns: 1024 },
    motion: {
      duration: { press: 96, fade: 128, min: 96, max: 384, stagger: 16, hold: 1024, spin: 1024 },
      durationPerSqrtPx: 24,
      easing: { tsume: [0.16, 1, 0.3, 1], push: [0.1, 0.5, 0.5, 1] },
    },
    notice: { base: 3072, perCharacter: 128 },
    shadow: { color: "#000000", blur: { 1: 6, 2: 12, 3: 24, inset: 6, insetHalf: 3 } },
    themes: { ...fill(names, (name) => themeOf(ThemeColor.THEMES[name])), proto: protoOf() },
  };
}
