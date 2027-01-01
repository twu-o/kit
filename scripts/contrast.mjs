// 色の組み合わせのコントラスト比を、すべてのテーマ × 明暗で計算する。
// docs/contrast.md の表と、CI で検査する a11y/contrast.json の元になる。
import { createRequire } from "node:module";
import { makeTokens, range } from "./tokens.mjs";

const { contrast } = createRequire(import.meta.url)("../color/color.js");
const { proto, ...themes } = makeTokens().themes;
const MODES = ["light", "dark"];

// 4 テーマ × 明暗の 8 通り。明暗で変わらない色（all）も、同じ名前で参照できるようにする
const LOOKS = Object.values(themes).flatMap((theme) =>
  MODES.map((mode) => ({ name: theme.name, mode, color: { ...theme.all, ...theme[mode] } })),
);

const FACES = ["bg/canvas", "bg/surface", "bg/surface-2", "bg/inset", "bg/field"];
const CODES = range(1, 4).map((i) => `code/${i}`);
const CHARTS = range(1, 8).map((i) => [`chart/${i}-on`, `chart/${i}`]);
const ENOUGH = "基準を満たす";
const cross = (words, faces) => words.flatMap((word) => faces.map((face) => [word, face]));
const pair = (word, face) => [[word, face]];

// [組み合わせ, 色の組み合わせ, 判定, 片方の明暗だけを対象にするならその名前]
const READ = [
  ["強調する文字 text/strong × 5 つの面", cross(["text/strong"], FACES), ENOUGH],
  ["本文 text/primary × 5 つの面", cross(["text/primary"], FACES), ENOUGH],
  ["補足 text/secondary × 5 つの面", cross(["text/secondary"], FACES), ENOUGH],
  [
    "薄い文字 text/muted × 5 つの面",
    cross(["text/muted"], FACES),
    "基準を満たす。くぼみの上でも使える",
  ],
  ["リンク text/link × 5 つの面", cross(["text/link"], FACES), ENOUGH],
  ["コードの色 code/1〜4 × くぼみ bg/inset", cross(CODES, ["bg/inset"]), ENOUGH],
  ["本文 × 選択した行 bg/selected", pair("text/primary", "bg/selected"), ENOUGH],
  ["補足 × 選択した行 bg/selected", pair("text/secondary", "bg/selected"), ENOUGH],
  [
    "薄い文字 × 選択した行 bg/selected",
    pair("text/muted", "bg/selected"),
    "**使わない**。選択した行には text/secondary 以上を使う",
  ],
  [
    "リンク × 選択した行 bg/selected",
    pair("text/link", "bg/selected"),
    "**使わない**。選択した行のリンクは、通常の文字の色に下線だけを付ける",
  ],
  [
    "差し色のボタンの文字 text/on-accent × accent/primary",
    pair("text/on-accent", "accent/primary"),
    "基準を満たす。最も低いのは Vinyl",
  ],
  ["暗い面 inverse/fg × inverse/bg", pair("inverse/fg", "inverse/bg"), ENOUGH],
  ["暗い面のホバー inverse/fg × inverse/hover", pair("inverse/fg", "inverse/hover"), ENOUGH],
  ["最も暗い面 inverse/fg × inverse/deep", pair("inverse/fg", "inverse/deep"), ENOUGH],
  ["ディスプレイ display/fg × display/bg", pair("display/fg", "display/bg"), ENOUGH],
  [
    "失敗の文字 status/on-danger × status/danger",
    pair("status/on-danger", "status/danger"),
    "基準を満たす（文字は黒に近い色）",
  ],
  [
    "成功の文字 status/on-success × status/success",
    pair("status/on-success", "status/success"),
    "基準を満たす（文字は黒に近い色）",
  ],
  ["分類の文字 chart/n-on × chart/n", CHARTS, ENOUGH],
];
const SHAPES = [
  ["フォーカス focus × 5 つの面", cross(["focus"], FACES), ENOUGH],
  ["フォーカス focus × 暗い面 inverse/bg", pair("focus", "inverse/bg"), ENOUGH],
  [
    "差し色 accent/primary × bg/canvas",
    pair("accent/primary", "bg/canvas"),
    "**文字には使わない**。リンクには、同じ色相で濃くした text/link を使う",
  ],
  [
    "操作できる部品の輪郭 border/control × 地・面・欄",
    cross(["border/control"], ["bg/canvas", "bg/surface", "bg/field"]),
    "基準なし。Light の地や欄の上で 3 を少し下回ることがある",
  ],
  [
    "暗い面 inverse/bg × bg/canvas（Dark）",
    pair("inverse/bg", "bg/canvas"),
    "Dark では影が見えにくいため、浮いた面ほど明るくする",
    "dark",
  ],
];

// 全角の文字を 2 文字分として数え、表の列をそろえる
const width = (text) =>
  [...text].reduce(
    (sum, c) => sum + (/[\u1100-\u115f\u2e80-\u303e\u3041-\uffdc]/u.test(c) ? 2 : 1),
    0,
  );
const pad = (text, size) => text + " ".repeat(size - width(text));
function table(head, rows) {
  const sizes = head.map((_, i) => Math.max(...[head, ...rows].map((row) => width(row[i]))));
  const line = (row) => `| ${row.map((text, i) => pad(text, sizes[i])).join(" | ")} |`;
  return [line(head), `| ${sizes.map((n) => "-".repeat(n)).join(" | ")} |`, ...rows.map(line)].join(
    "\n",
  );
}

const HEAD = ["組み合わせ", "コントラスト比（最小〜最大）", "判定"];
function rowsOf(list) {
  return list.map(([name, pairs, seen, only]) => {
    const ratios = LOOKS.filter(({ mode }) => !only || mode === only).flatMap(({ color }) =>
      pairs.map(([a, b]) => contrast(color[a], color[b])),
    );
    const digits = only ? 2 : 1; // 片方の明暗だけの表では、差が小さいので桁数を増やす
    const [low, high] = [Math.min(...ratios), Math.max(...ratios)].map((v) => v.toFixed(digits));
    return [name, low === high ? low : `${low}〜${high}`, seen];
  });
}
export const makeTables = () => ({
  read: table(HEAD, rowsOf(READ)),
  shapes: table(HEAD, rowsOf(SHAPES)),
});

// CI で検査する組み合わせ。文字とフォーカスは、コントラストが最も低くなる面（ライトモードはくぼみ、ダークモードは面）の上で検査する
const LOOK_TEXTS = ["text/strong", "text/primary", "text/secondary", "text/muted", "text/link"];
const PROTO_PAIRS = [
  ["ink", "face"],
  ["ink", "well"],
  ["print", "face"],
  ["print", "well"],
  ["link", "face"],
  ["on-state", "good"],
  ["on-state", "bad"],
  ["on-chip", "one"],
  ["focus", "face", "ui"],
];
function pairsOf({ name, mode, color }) {
  const worst = mode === "dark" ? "bg/surface" : "bg/inset";
  const texts = [
    ...cross(LOOK_TEXTS, [worst]),
    ...cross(CODES, ["bg/inset"]),
    ["text/secondary", "bg/selected"],
    ["text/on-accent", "accent/primary"],
    ["inverse/fg", "inverse/bg"],
  ];
  // 明暗で変わらない色は、1 回だけ検査する
  const shared = [
    ["status/on-success", "status/success"],
    ["status/on-danger", "status/danger"],
    ["display/fg", "display/bg"],
    ...CHARTS,
  ];
  const item =
    (use, more) =>
    ([fg, bg]) => ({
      name: `${name} ${mode}: ${fg} / ${bg}`,
      fg: color[fg],
      bg: color[bg],
      use,
      ...more,
    });
  return [
    ...texts.map(item("text", { min: 4.6 })),
    item("ui")(["focus", worst]),
    ...(mode === "light" ? shared.map(item("text", { min: 4.6 })) : []),
  ];
}
export function makePairs() {
  const pairs = LOOKS.flatMap(pairsOf);
  for (const mode of MODES)
    for (const [fg, bg, use = "text"] of PROTO_PAIRS)
      pairs.push({
        name: `Proto ${mode}: ${fg} / ${bg}`,
        fg: proto[mode][fg],
        bg: proto[mode][bg],
        use,
      });
  return { $comment: "scripts/build.mjs で生成する。直接編集しない", pairs };
}
