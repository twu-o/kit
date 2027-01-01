/* 差し色と地の色の 2 つから、画面のすべての色を計算する。ルールは ../docs/foundations.md の「色」
   色は OKLCH（l = 明度 0〜1、c = 彩度、h = 色相 0〜360）で計算し、最後に #rrggbb へ変換する */
const ThemeColor = (() => {
  // テーマごとに決めるのは、この 3 つだけ
  const THEMES = {
    enamel: { name: "Enamel", accent: "#f982a2", light: "#faf7f8", dark: "#22252a" },
    clay: { name: "Clay", accent: "#bc8478", light: "#ebe8df", dark: "#2b2824" },
    graphite: { name: "Graphite", accent: "#3b82f6", light: "#efefec", dark: "#1e1f22" },
    vinyl: { name: "Vinyl", accent: "#f83366", light: "#f8f7f6", dark: "#131824" },
    proto: { name: "Proto", accent: "#49e0b2", light: "#f9f7f9", dark: "#393c43" },
  };
  const STEP = 0.04; // 面とくぼみの、明度の 1 段
  // 状態の色（成功・失敗・注意・情報）の、調整前の色相
  const GREEN = 150;
  const RED = 25;
  const YELLOW = 85;
  const BLUE = 250;
  const NEAR = 40; // 差し色との差がこの角度より小さい状態の色は、差し色に近づけず、不足する角度の半分だけ離す
  const LEAN = 0.1; // 状態の色相を差し色に近づける割合
  const clamp = (v) => Math.min(1, Math.max(0, v));

  // ── 色の変換 ──
  const rgbOf = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const toHex = (rgb) =>
    `#${rgb
      .map((v) => Math.round(clamp(v) * 255))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")}`;
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  function oklch(hex) {
    const [r, g, b] = rgbOf(hex).map(toLinear);
    const [l, m, s] = [
      0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
      0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
      0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
    ].map(Math.cbrt);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
  }
  function linear({ l, c, h }) {
    const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
    const [L, M, S] = [
      l + 0.3963377774 * a + 0.2158037573 * b,
      l - 0.1055613458 * a - 0.0638541728 * b,
      l - 0.0894841775 * a - 1.291485548 * b,
    ].map((v) => v ** 3);
    return [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ];
  }
  // 色域外の色は、明度と色相を変えずに、色域に収まるまで彩度を下げる
  function hexOf({ l, c, h }) {
    const inside = (v) => linear({ l, c: v, h }).every((x) => x > -0.0005 && x < 1.0005);
    let [low, high] = [0, c];
    if (!inside(c)) {
      for (let i = 0; i < 20; i++) {
        const mid = (low + high) / 2;
        if (inside(mid)) low = mid;
        else high = mid;
      }
      high = low;
    }
    return toHex(linear({ l, c: high, h }).map((v) => toGamma(Math.max(0, v))));
  }

  // ── コントラスト比 ──
  // WCAG 2.2 の相対輝度とコントラスト比。rgb は 0〜1
  function luminance(rgb) {
    const [r, g, b] = rgb.map(toLinear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const ratioOf = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  const light = (hex) => luminance(rgbOf(hex));
  const contrast = (a, b) => ratioOf(light(a), light(b));
  // 色相と彩度を保ったまま、bg とのコントラスト比が ratio になる明度にする。最初から満たしていれば変えない
  function reach(color, bg, ratio, keep) {
    if (keep && contrast(hexOf(color), bg) >= ratio) return hexOf(color);
    const up = light(bg) < 0.18;
    let [near, far] = [oklch(bg).l, up ? 1 : 0];
    for (let i = 0; i < 24; i++) {
      const l = (near + far) / 2;
      if (contrast(hexOf({ ...color, l }), bg) >= ratio) far = l;
      else near = l;
    }
    return hexOf({ ...color, l: far });
  }
  const mix = (a, b, k) => {
    const to = rgbOf(b);
    return toHex(rgbOf(a).map((v, i) => v + (to[i] - v) * k));
  };

  // ── すべての色 ──
  function make({ accent, light: day, dark: night }, { mode = "light" } = {}) {
    const isDark = mode === "dark";
    const canvas = isDark ? night : day;
    const ground = oklch(canvas);
    const lead = oklch(accent);
    const step = (n) => hexOf({ ...ground, l: clamp(ground.l + n * STEP) });
    const surface = step(1);
    const inset = step(-1);
    // 文字はどの面にも置くので、コントラストが最も低くなる面を基準にする
    const worst = isDark ? surface : inset;
    const grey = (ratio) => reach({ ...ground, c: Math.min(ground.c, 0.02) }, worst, ratio);
    const [strong, ink, soft, sub] = [grey(12), grey(8), grey(6), grey(4.6)];
    const well = step(-0.5); // 半分のくぼみ。入力欄の初期状態と、ホバー時
    const away = isDark ? 1 : -1; // 地から離れる方向の明度。線は、離れるほどはっきり見える
    // 暗い面。ライトモードでは最も濃い文字と同じ色、ダークモードでは地より 2 段明るい色。最も暗い面は明度を半分にする
    const panel = isDark ? step(2) : strong;
    const deep = hexOf({ ...oklch(panel), l: oklch(panel).l / 2 });
    // 塗りつぶした面の上の文字。白でコントラストが足りなければ、濃い文字にする
    const on = (face) =>
      contrast("#ffffff", face) >= 4.5
        ? "#ffffff"
        : reach({ l: 0.22, c: 0.01, h: ground.h }, face, 4.6, true);
    // 差し色の色相だけを変えた色
    const tone = (h) => ({ l: lead.l, c: Math.max(lead.c, 0.1), h: (h + 360) % 360 });
    // 状態の色は、どのテーマでも同じくらい目立つ明度にする
    const paint = (h) => hexOf({ l: 0.7, c: 0.18, h });
    const pull = (h) => {
      const gap = ((lead.h - h + 540) % 360) - 180;
      const near = NEAR - Math.abs(gap);
      return near > 0 ? h - (Math.sign(gap || 1) * near) / 2 : h + gap * LEAN;
    };
    const [good, bad, warn, info] = [GREEN, RED, YELLOW, BLUE].map((h) => paint(pull(h)));
    // ディスプレイ。差し色の反対の色相で、暗い地に明るい文字を表示する
    const screen = hexOf({ l: 0.35, c: 0.05, h: lead.h + 180 });
    const glow = hexOf({ l: 0.88, c: 0.13, h: lead.h + 180 });
    const kinds = Array.from({ length: 8 }, (_, i) => hexOf(tone(lead.h + i * 45)));
    // 文字に使う色相（リンク・コード）と、輪郭
    const words = (h) => reach(tone(h), worst, 4.6, true);
    return {
      canvas,
      surface,
      raised: mix(canvas, surface, 0.5), // 地と面の間
      inset,
      well,
      line: step(away * 2), // 区切り線
      edge: step(away * 4), // 強い線
      frame: step(away * 8), // 操作できる部品の輪郭
      strong,
      ink,
      soft,
      sub,
      panel,
      deep,
      panelHover: mix(panel, "#ffffff", 0.16),
      screen,
      glow,
      accent,
      onAccent: on(accent),
      link: words(lead.h),
      focus: reach(lead, worst, 3, true),
      select: mix(canvas, accent, 0.2),
      good,
      onGood: on(good),
      bad,
      onBad: on(bad),
      warn,
      info,
      kinds,
      onKinds: kinds.map(on),
      code: [0, 90, 180, 270].map((d) => words(lead.h + d)),
    };
  }

  // Figma の変数に登録する形式で、変数名ごとの色を返す
  function figma(theme) {
    const out = {};
    for (const mode of ["light", "dark"]) {
      const p = make(theme, { mode });
      const names = {
        "bg/canvas": p.canvas,
        "bg/surface": p.surface,
        "bg/surface-2": p.raised,
        "bg/inset": p.inset,
        "bg/field": p.well,
        "bg/hover": p.well,
        "bg/selected": p.select,
        "border/default": p.line,
        "border/strong": p.edge,
        "border/control": p.frame,
        "border/selected": p.focus,
        focus: p.focus,
        "text/strong": p.strong,
        "text/primary": p.ink,
        "text/secondary": p.soft,
        "text/muted": p.sub,
        "text/link": p.link,
        "text/on-accent": p.onAccent,
        "accent/primary": p.accent,
        "accent/secondary": p.accent,
        "inverse/bg": p.panel,
        "inverse/deep": p.deep,
        "inverse/hover": p.panelHover,
      };
      p.code.forEach((color, i) => (names[`code/${i + 1}`] = color));
      for (const [name, color] of Object.entries(names)) out[`${mode}/${name}`] = color;
    }
    const p = make(theme);
    Object.assign(out, {
      "all/status/success": p.good,
      "all/status/on-success": p.onGood,
      "all/status/danger": p.bad,
      "all/status/on-danger": p.onBad,
      "all/status/warning": p.warn,
      "all/status/info": p.info,
      "all/display/bg": p.screen,
      "all/display/fg": p.glow,
    });
    p.kinds.forEach((color, i) => {
      out[`all/chart/${i + 1}`] = color;
      out[`all/chart/${i + 1}-on`] = p.onKinds[i];
    });
    return out;
  }
  return { THEMES, make, figma, contrast, luminance, ratioOf, oklch, hexOf };
})();
if (typeof module === "object") module.exports = ThemeColor;
