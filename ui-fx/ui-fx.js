/* ui-fx.js  削除・通知・読み込みのエフェクト。ほかのライブラリは不要。

   削除:      UIFX.split(削除する行, () => 行.remove())
   通知:      UIFX.band(ボタン, "保存しました")
   読み込み:  const l = UIFX.load(枠, { label: "一覧を読み込んでいます" });
              await l.done();

   色は CSS の変数で変える: --fx-metal1〜3（読み込みの立方体） --fx-back（読み込みの背景）
   --fx-panel（通知の帯の背景）
   時間は ../docs/foundations.md の数列（96〜384ms）から選ぶ。位置の動きはすべて、最後に吸い付いて止まる曲線 tsume を使う。 */
(() => {
  "use strict";
  if (typeof document === "undefined") return; // サーバー側で読み込まれたときは何もしない

  // ── 設定（UIFX.wait = 256 のように変えられる） ──
  const settings = {
    special: 384, // 特別な動き（ms）。上限は 384
    rate: 1, // 再生の速さ。デモでゆっくり再生するために使う
    calm: null, // true / false で上書きする。null なら OS の「動きを減らす」設定に合わせる
    wait: 512, // これより早く終わる読み込みでは、何も表示しない（ms）
    controls: 4096, // この時間を過ぎたら「動きを停止」「キャンセル」を表示する（ms）
    long: 8192, // この時間を過ぎたら「時間がかかっています」を追加する（ms）
  };
  const isCalm = () => settings.calm ?? matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TSUME = "cubic-bezier(.16,1,.3,1)"; // 最初は速く、最後に吸い付いて止まる

  // ── 計算の補助関数 ──
  const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const span = (t, from, to) => clamp((t - from) / (to - from)); // from〜to の間のどの位置か（0〜1）
  const outExpo = (u) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u));
  const smooth = (u) => u * u * (3 - 2 * u);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const boxOf = (el) => el.getBoundingClientRect();
  // 閉じたダイアログや非表示のタブの中の部品は、大きさが 0 になる。最後に表示していた位置を使うために判定する
  const isShown = (el) => el.isConnected && el.getClientRects().length > 0;
  // 開いているダイアログの中なら、そのダイアログ。それ以外は body
  const hostOf = (el) => el.closest("dialog[open]") || document.body;

  // ── 色 ──
  const DEFAULT_COLORS = { metal1: "#6f6058", metal2: "#c9b3a4", metal3: "#fff6ee" };
  const rgb = (color) => `rgb(${color.map(Math.round).join()})`;
  const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));

  let pixel;
  // CSS の色を [赤, 緑, 青] に変換する。oklch() なども、1 画素だけ塗って読み取る
  function parseColor(text) {
    const numbers = text.match(/-?[\d.]+(e-?\d+)?/g) || [];
    if (/^rgba?\(/.test(text)) return numbers.slice(0, 3).map(Number);
    if (/^color\(srgb /.test(text)) return numbers.slice(0, 3).map((v) => clamp(+v) * 255);
    if (!pixel) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      pixel = canvas.getContext("2d", { willReadFrequently: true });
    }
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = text;
    pixel.fillRect(0, 0, 1, 1);
    return [...pixel.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }
  // 部品に適用されている --fx-metal1〜3 を読み取る。部品の周囲には要素を追加しない
  function readColors(el) {
    const style = getComputedStyle(el);
    const holder = document.createElement("div");
    const probe = document.createElement("i");
    holder.style.cssText = `position:absolute;visibility:hidden;forced-color-adjust:none;color:${style.color}`;
    holder.style.colorScheme = style.colorScheme;
    holder.append(probe);
    document.body.append(holder);
    const colors = {};
    for (const name in DEFAULT_COLORS) {
      probe.style.color = "";
      probe.style.color = style.getPropertyValue(`--fx-${name}`).trim() || DEFAULT_COLORS[name];
      if (!probe.style.color) probe.style.color = DEFAULT_COLORS[name];
      colors[name] = parseColor(getComputedStyle(probe).color);
    }
    holder.remove();
    return colors;
  }

  // ── 画面の最前面に重ねるレイヤー。エフェクトの再生中だけ表示する ──
  let layer;
  const guests = new Set(); // レイヤーに置いた要素（削除する行の複製・通知の帯）

  function openLayer(el) {
    if (!layer) {
      layer = document.createElement("div");
      layer.setAttribute("aria-hidden", "true");
      layer.style.cssText =
        "position:fixed;inset:0;width:auto;height:auto;max-width:none;max-height:none;margin:0;border:0;padding:0;background:none;overflow:hidden;pointer-events:none;z-index:2147483000";
    }
    if (layer.showPopover) {
      // ダイアログや全画面表示よりも手前に作り直す
      layer.popover = "manual";
      if (!layer.isConnected) document.body.append(layer);
      if (layer.matches(":popover-open")) layer.hidePopover();
      layer.showPopover();
    } else if (layer.parentElement !== hostOf(el)) hostOf(el).append(layer);
    layer.style.display = "block";
  }
  function closeLayer() {
    if (guests.size) return;
    if (layer.hidePopover && layer.matches(":popover-open")) layer.hidePopover();
    layer.style.display = "none";
  }

  // レイヤーに置いた要素を、元の部品のスクロールに合わせて動かす。返す関数を呼ぶと止める
  function follow(update) {
    addEventListener("scroll", update, { capture: true, passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update, { capture: true });
      removeEventListener("resize", update);
    };
  }
  // アニメーションの終了を待つ。非表示のタブで終了のイベントが届かなくても、時間が来たら進む
  const finish = (animation, durationMs) =>
    Promise.race([
      animation.finished.catch(() => {}),
      sleep(durationMs / animation.playbackRate + 256),
    ]);
  function animate(el, keyframes, options) {
    const animation = el.animate(keyframes, options);
    animation.playbackRate = settings.rate;
    return finish(animation, options.duration);
  }

  // ── 削除 ──
  // 複製に引き継ぐスタイル。レイヤーに移すと親要素で指定したスタイルが外れるので、計算後の値をコピーする。
  // 一括指定のプロパティ（border・font）は、辺ごとに異なるときなどに空になるので、個別に読み取る
  const LOOKS = (
    "display box-sizing width height min-width min-height max-width max-height aspect-ratio margin padding " +
    "border-top border-right border-bottom border-left border-radius background box-shadow color opacity visibility " +
    "font-family font-size font-weight font-style font-stretch font-variant-numeric font-feature-settings line-height " +
    "letter-spacing word-spacing text-align text-decoration text-transform text-shadow text-overflow text-indent " +
    "white-space vertical-align writing-mode direction list-style " +
    "flex-direction flex-wrap flex-grow flex-shrink flex-basis align-items align-self align-content " +
    "justify-content justify-items justify-self gap order " +
    "grid-template-columns grid-template-rows grid-column grid-row grid-auto-flow " +
    "position inset float overflow object-fit object-position " +
    "transform transform-origin rotate scale translate filter clip-path mask " +
    "fill stroke stroke-width appearance accent-color color-scheme"
  ).split(" ");
  const withInside = (el) => [el, ...el.querySelectorAll("*")];
  // 複製を作る。cloneNode だけでは複製されない、入力の値や canvas の内容もコピーする
  function cloneLive(el) {
    const copy = el.cloneNode(true);
    const targets = withInside(copy);
    withInside(el).forEach((source, i) => {
      const target = targets[i];
      if (source.tagName === "SELECT") target.selectedIndex = source.selectedIndex;
      else if (source.tagName === "CANVAS" && source.width && source.height)
        target.getContext("2d")?.drawImage(source, 0, 0);
      else if (source.tagName === "IFRAME") target.removeAttribute("src");
      if ("muted" in target) target.muted = true;
    });
    copy.inert = true;
    return copy;
  }
  function copyLook(el) {
    const copy = cloneLive(el);
    const targets = withInside(copy);
    withInside(el).forEach((source, i) => {
      const target = targets[i];
      // id や、ラジオボタンのグループが重複しないようにする
      for (const name of ["id", "name", "for", "autofocus"]) target.removeAttribute(name);
      if (!target.style || i >= 128) return;
      const style = getComputedStyle(source);
      for (const look of LOOKS) target.style.setProperty(look, style.getPropertyValue(look));
      target.style.animation = target.style.transition = "none";
    });
    return copy;
  }

  // 消えた後の隙間を、分割の終了と同時に詰め終える。下の行が 1 フレームで飛び上がるのを防ぐ
  function closeGap(el, box, durationMs) {
    const style = getComputedStyle(el);
    const gap = parseFloat(getComputedStyle(el.parentElement || el).rowGap) || 0;
    const from = {
      boxSizing: "border-box",
      overflow: "hidden",
      height: `${box.height}px`,
      minHeight: "0",
      paddingBlock: style.paddingBlock,
      borderBlockWidth: style.borderBlockWidth,
      marginBlock: style.marginBlock,
    };
    const to = { ...from, height: "0", paddingBlock: "0", borderBlockWidth: "0" };
    to.marginBlock = `0 ${-gap}px`;
    const animation = el.animate([from, to], {
      duration: 192,
      delay: durationMs - 192,
      easing: TSUME,
      fill: "forwards",
    });
    animation.playbackRate = settings.rate;
    return animation;
  }

  // 同じ見た目の複製を 8 つに分割し、離しながら大きさを 0 にする
  // onGone が Promise を返すなら、完了するまで元の要素を隠しておく
  const splitting = new WeakMap();
  function split(el, onGone) {
    // 続けて 2 回押されても、削除する処理は 1 回だけ呼ぶ
    if (!splitting.has(el))
      splitting.set(
        el,
        splitOnce(el, onGone).finally(() => splitting.delete(el)),
      );
    return splitting.get(el);
  }
  async function splitOnce(el, onGone) {
    const box = boxOf(el);
    const durationMs = settings.special;
    const visibility = el.style.visibility;
    let closing;
    // 多くの行を一度に削除するときは、9 つ目からは薄くするだけにして、画面が止まるのを防ぐ
    const isCrowded = guests.size >= 8;
    if (isCalm() || isCrowded) await animate(el, { opacity: [1, 0] }, { duration: 256 });
    else if (!document.hidden && box.width && box.height) {
      const isWide = box.width > box.height * 2.5;
      const isTall = box.height > box.width * 2.5;
      const columns = isWide ? 4 : 2;
      const rows = isTall ? 4 : 2;
      const holder = document.createElement("div");
      holder.style.cssText = `position:absolute;left:0;top:0;width:${box.width}px;height:${box.height}px`;
      const look = copyLook(el);
      look.style.cssText += `;position:absolute;inset:0 auto auto 0;margin:0;width:${box.width}px;height:${box.height}px;box-sizing:border-box;transform:none;translate:none;rotate:none;scale:none`;
      openLayer(el);
      guests.add(holder);
      layer.append(holder);
      const origin = boxOf(layer);
      const place = () => {
        if (!isShown(el)) return;
        const now = boxOf(el);
        holder.style.translate = `${now.left - origin.left}px ${now.top - origin.top}px`;
      };
      place();
      const unfollow = follow(place);
      const flights = [];
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
          const piece = cloneLive(look);
          const cx = (column + 0.5) / columns;
          const cy = (row + 0.5) / rows;
          const cut = [
            row / rows,
            1 - (column + 1) / columns,
            1 - (row + 1) / rows,
            column / columns,
          ];
          piece.style.clipPath = `inset(${cut.map((v) => v * 100 + "%").join(" ")})`;
          piece.style.transformOrigin = `${cx * 100}% ${cy * 100}%`;
          holder.append(piece);
          const dx = (cx - 0.5) * 2 * 32 + (row ? 5 : -5);
          const dy = (cy - 0.5) * 2 * 20;
          const keyframes = [
            { transform: "none", filter: "brightness(1.12)", easing: TSUME },
            {
              transform: `translate(${dx * 0.8}px,${dy * 0.8}px) scale(.86)`,
              filter: "none",
              offset: 0.4,
              easing: TSUME,
            },
            { transform: `translate(${dx}px,${dy}px) scale(0)` },
          ];
          flights.push(animate(piece, keyframes, { duration: durationMs, fill: "forwards" }));
        }
      el.style.visibility = "hidden";
      closing = closeGap(el, box, durationMs);
      await Promise.all(flights);
      unfollow();
      holder.remove();
      guests.delete(holder);
      closeLayer();
    }
    el.style.visibility = "hidden";
    try {
      if (onGone) await onGone();
      // React などでは、呼び出しから少し遅れて行が削除される。その前に再表示しないように待つ
      if (onGone && el.isConnected) await sleep(32);
    } finally {
      closing?.cancel(); // 削除されなかったときは、元の表示に戻す
      el.style.visibility = visibility;
    }
  }

  // ── 通知 ──
  // 読み上げ用の要素。ダイアログが開いている間は、その中に置かないと読み上げられない
  const voices = new WeakMap();
  function say(text, host = document.body) {
    let voice = voices.get(host);
    if (!voice?.isConnected) {
      voice = document.createElement("div");
      voice.setAttribute("role", "status");
      voice.style.cssText =
        "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
      host.append(voice);
      voices.set(host, voice);
    }
    voice.textContent = "";
    setTimeout(() => (voice.textContent = text), 64);
  }
  if (document.body) say("");
  else addEventListener("DOMContentLoaded", () => say(""));

  // 左から右へ帯が開き、文字は少し右から現れる
  const bands = new WeakMap();
  // hold は表示する時間。指定しなければ、文が長いほど長くする
  async function band(el, text, { hold = 3072 + 128 * text.length, mark = "✓ " } = {}) {
    say(text, hostOf(el));
    bands.get(el)?.(); // 前の通知が残っていたら置き換える
    const panel = getComputedStyle(el).getPropertyValue("--fx-panel").trim() || "#302f2d";
    const root = document.createElement("div");
    const screenWidth = document.documentElement.clientWidth;
    const words = document.createElement("span");
    words.textContent = mark + text;
    words.style.cssText = "display:inline-block";
    // 透明の枠線は、ハイコントラストモードのときだけ見える線になる
    root.style.cssText = `position:absolute;left:0;top:0;box-sizing:border-box;width:max-content;max-width:${screenWidth - 16}px;background:${panel};color:#fff;font:700 14px/24px "Noto Sans JP",system-ui,sans-serif;padding:3px 15px;border:1px solid transparent;border-radius:16px 16px 0 16px;overflow:hidden`;
    root.append(words);
    openLayer(el);
    guests.add(root);
    layer.append(root);
    // 上と下のどちらに表示するかは、最初に決めて変えない（スクロール中に位置が飛ばないように）
    const height = root.offsetHeight;
    const isAbove = boxOf(el).top - boxOf(layer).top > height + 16;
    const place = () => {
      if (!isShown(el)) return;
      const box = boxOf(el);
      const screen = boxOf(layer);
      const x = clamp(box.left - screen.left, 8, Math.max(8, screenWidth - root.offsetWidth - 8));
      const y = (isAbove ? box.top - height - 8 : box.bottom + 8) - screen.top;
      root.style.translate = `${x}px ${y}px`;
    };
    place();
    const unfollow = follow(place);
    let isGone = false;
    const remove = () => {
      if (isGone) return;
      isGone = true;
      unfollow();
      root.remove();
      guests.delete(root);
      if (bands.get(el) === remove) bands.delete(el);
      closeLayer();
    };
    bands.set(el, remove);
    if (isCalm()) await animate(root, { opacity: [0, 1] }, { duration: 256 });
    else {
      const timing = { duration: 256, easing: TSUME, fill: "both" };
      animate(words, { transform: ["translateX(16px)", "none"] }, timing);
      await animate(root, { clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"] }, timing);
    }
    await sleep(hold);
    if (!isGone) await animate(root, { opacity: [1, 0] }, { duration: 128, fill: "forwards" });
    remove();
  }

  // ── 読み込みのアニメーション ──
  // 立体を、横（a）と縦（b）に回転する
  const rotate = (p, a, b) => {
    const x = p[0] * Math.cos(a) + p[2] * Math.sin(a);
    const z = -p[0] * Math.sin(a) + p[2] * Math.cos(a);
    return [x, p[1] * Math.cos(b) - z * Math.sin(b), p[1] * Math.sin(b) + z * Math.cos(b)];
  };
  // 面の向きから金属の色を決める（空・地平線・地面の映り込みを再現する）
  function metalColor(normal, colors, heat) {
    const y = normal[1] + normal[0] * 0.12;
    const shine = Math.max(0, normal[0] * -0.42 + normal[1] * 0.68 + normal[2] * 0.6) ** 16;
    const ground = lerp(0.24, 0.46, clamp(y / -0.8));
    const sky = 0.52 + 0.3 * y;
    const light = clamp(
      lerp(ground, sky, smooth(clamp((y + 0.2) / 0.4))) + 0.12 * normal[2] + 0.85 * shine,
    );
    const metal =
      light < 0.5
        ? mix(colors.metal1, colors.metal2, light * 2)
        : mix(colors.metal2, colors.metal3, light * 2 - 1);
    return mix(metal, colors.metal3, heat);
  }
  // 面ごとの [横の軸, 縦の軸, 向きの軸, 向き]
  const FACES = [0, 1, 2].flatMap((i) =>
    [1, -1].map((sign) => [i, (i + 1) % 3, (i + 2) % 3, sign]),
  );
  // 角の丸み round を 0→1 にすると、立方体が球になる。steps は丸い部分の分割数
  function drawSolid(g, { cx, cy, half, round, a, b, offset, steps, colors, heat }) {
    const r = Math.max(round, 0.06);
    const inner = 1 - r; // ここまでが平らな面で、外側は丸い角
    const lines = [];
    for (let i = steps; i >= 0; i--) lines.push(-inner - r * Math.tan(((Math.PI / 4) * i) / steps));
    for (let i = inner > 0.001 ? 0 : 1; i <= steps; i++) lines.push(-lines[steps - i]);
    const count = lines.length;
    // 平らな面は、上から下へ映り込みを少し変えて金属らしく見せる。丸い部分は 1 色ずつ塗る
    const reflection = 0.16 * clamp(1 - (r - 0.08) / 0.2); // 丸くなるほど、丸い部分との差を小さくする
    const shade = (corners, normal) => {
      const [x, y, z] = rotate(normal, a, b);
      const tone = (tilt) => rgb(metalColor([x, y + tilt, z], colors, heat));
      if (!reflection || Math.max(...normal.map(Math.abs)) < 0.999) return tone(0);
      const ys = corners.map((corner) => corner.y);
      const paint = g.createLinearGradient(cx, Math.min(...ys), cx, Math.max(...ys));
      paint.addColorStop(0, tone(reflection));
      paint.addColorStop(1, tone(-reflection));
      return paint;
    };
    for (const [axisU, axisV, axisW, sign] of FACES) {
      const facing = [0, 0, 0];
      facing[axisW] = sign;
      if (rotate(facing, a, b)[2] < -0.71) continue; // 丸い角を含めて、全体が裏を向いている面
      const points = [];
      for (const u of lines)
        for (const v of lines) {
          const p = [0, 0, 0];
          p[axisU] = u;
          p[axisV] = v;
          p[axisW] = sign;
          const core = p.map((q) => clamp(q, -inner, inner));
          const out = p.map((q, i) => q - core[i]);
          const length = Math.hypot(...out) || 1;
          const normal = out.map((q) => q / length);
          const spot = rotate(core.map((q, i) => (q + normal[i] * r) * half + offset[i]), a, b); // prettier-ignore
          points.push({ x: cx + spot[0], y: cy - spot[1], normal });
        }
      for (let i = 0; i < count - 1; i++)
        for (let j = 0; j < count - 1; j++) {
          const at = i * count + j;
          const corners = [points[at], points[at + count], points[at + count + 1], points[at + 1]];
          const [p, q, o, s] = corners;
          // 画面上の頂点の順序で、裏を向いた部分を除く
          const turn = (o.x - p.x) * (s.y - q.y) - (o.y - p.y) * (s.x - q.x);
          if (turn * sign >= 0) continue;
          const normal = [0, 1, 2].map(
            (k) => (p.normal[k] + q.normal[k] + o.normal[k] + s.normal[k]) / 4,
          );
          g.fillStyle = g.strokeStyle = shade(corners, normal);
          g.lineWidth = 0.8;
          g.beginPath();
          for (const corner of corners) g.lineTo(corner.x, corner.y);
          g.closePath();
          g.fill();
          g.stroke();
        }
    }
  }
  const CORNERS = [...Array(8)].map((_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);

  // 立方体が球になり、割れて、また集まる。1 周 3072ms で、光るのは 1 周に 1 回
  // t は開始からの ms、ending は終了時のエフェクトの進み具合（0〜1、まだなら null）
  function drawCube(g, { width, height, t, colors, ending }) {
    const base = Math.min(width, height) * 0.23;
    const q = t % 3072;
    let round = 0; // 0 立方体 → 1 球
    let scale = 1;
    let apart = 1; // 8 つに分かれたときの間隔
    let small = 1; // 8 つに分かれたときの 1 つの大きさ
    let heat = 0; // 白く光る強さ
    let isSplit = false;
    if (ending != null) {
      isSplit = true;
      heat = 0.7 * (1 - ending);
      apart = 1 + 1.2 * outExpo(ending);
      small = 1 - ending;
    } else if (q < 896) {
      round = q < 256 ? smooth(q / 256) : 1 - smooth(span(q, 640, 896));
      scale = 1 + 0.32 * round;
    } else if (q < 1280) {
      scale = 1;
    } else if (q < 1408) {
      const u = (q - 1280) / 128;
      scale = u < 0.4 ? 1 + (0.18 * u) / 0.4 : lerp(1.18, 0.5, (u - 0.4) / 0.6);
      heat = 0.5 * u;
    } else if (q < 1536) {
      scale = lerp(0.5, 1, smooth((q - 1408) / 128));
      heat = 0.6;
    } else {
      const opened = outExpo(span(q, 1536, 2048));
      const back = smooth(span(q, 2432, 3008));
      isSplit = true;
      apart = 1 + 0.75 * opened * (1 - back);
      small = lerp(1, 0.6, opened * (1 - back));
      heat = 0.6 * (1 - span(q, 1536, 2048));
    }
    const a = 0.5 + ((q / 3072) * Math.PI) / 2;
    const b = 0.42;
    const common = { cx: width / 2, cy: height / 2, a, b, colors, heat };
    if (!isSplit) {
      const steps = round > 0.02 ? 5 : 2;
      drawSolid(g, { ...common, half: base * scale, round, offset: [0, 0, 0], steps });
      return;
    }
    if (small <= 0.02) return;
    const byDepth = [...CORNERS].sort((p, q) => rotate(p, a, b)[2] - rotate(q, a, b)[2]);
    for (const corner of byDepth) {
      const offset = corner.map((v) => v * base * 0.5 * apart);
      drawSolid(g, {
        ...common,
        half: base * 0.5 * small * 0.985,
        round: 0.08,
        offset,
        steps: 1,
      });
    }
  }

  // ── 読み込み ──
  const loads = new WeakMap(); // 枠ごとの、表示中の読み込み
  const LONG_TEXT = "時間がかかっています。お待ちください。";

  /* options: label（空文字列なら文言を表示しない）, size, wait, background,
     controls（false なら「動きを停止」「キャンセル」を表示しない）, onCancel */
  function load(el, options = {}) {
    const isPage = el === document.body || el === document.documentElement;
    if (isPage) el = document.body;
    loads.get(el)?.close(); // 前の読み込み表示が残っていたら置き換える

    const colors = readColors(el);
    const waitMs = options.wait ?? settings.wait;
    const fullButtonHeight = matchMedia("(any-pointer: coarse)").matches ? 48 : 32;
    let buttonHeight = fullButtonHeight;
    const before = { position: el.style.position, minHeight: el.style.minHeight };
    const label = options.label ?? "読み込んでいます…";
    let isStill = isCalm();
    let isOver = false; // 終了時のエフェクトを始めたかどうか
    let isClosed = false; // 後始末まで終わったかどうか
    let ending = null;
    let onEnded;
    let t = 0;
    let frame = 0;
    let lastTime = 0;
    let shownAt = 0;
    let covered = []; // 読み込み中に操作できなくする要素
    let focusBefore;
    let root, picture, g, line, buttons, note;
    let isLow, hasToggle, hasNote;
    let fittedSize = ""; // 現在のアニメーションを作ったときの枠の大きさ
    const timers = [];
    const later = (run, ms) => timers.push(setTimeout(run, Math.max(0, ms) / settings.rate));

    if (!isPage) el.setAttribute("aria-busy", "true");
    later(show, waitMs);

    function show() {
      shownAt = performance.now();
      if (!isPage && getComputedStyle(el).position === "static") el.style.position = "relative";
      focusBefore = document.activeElement;
      covered = [...el.children].filter(
        (node) => !node.inert && node !== layer && node !== voices.get(el),
      );
      for (const node of covered) node.inert = true;
      build();
      el.append(root);
      stickToScroll();
      resizing.observe(isPage ? document.documentElement : el);
      addEventListener("resize", fit);
      if (label) say(label, hostOf(el));
      paint();
      startLoop();
      root.animate({ opacity: [0, 1] }, { duration: 128 });
      later(showButtons, settings.controls - waitMs);
      later(showNote, settings.long - waitMs);
    }

    // 枠の大きさに合わせて配置する。低い枠（一覧の行など）では横に並べる
    function build() {
      if (!isPage && el.clientHeight < 32) el.style.minHeight = "64px"; // 内容がまだない枠
      const [width, height] = frameSize();
      fittedSize = `${width}x${height}`;
      isLow = height < 160;
      buttonHeight = isLow ? clamp(height - 8, 24, fullButtonHeight) : fullButtonHeight;
      // 狭い行では、優先度の高い「キャンセル」だけを表示する
      hasToggle = !isCalm() && !(isLow && width < 520 && options.onCancel);
      hasNote = !isLow || height >= 96 || width >= 640;
      const hasButtons = options.controls !== false && (hasToggle || options.onCancel);
      // 後から表示するボタンと文言の領域をあらかじめ空けておき、表示したときにアニメーションの位置が変わらないようにする
      const noteHeight = 21;
      const reserved = isLow ? 0 : (hasButtons ? buttonHeight + 8 : 0) + noteHeight;
      const wanted = options.size || 96;
      const room = height - 32 - (label ? 29 : 0) - 8 - reserved;
      const size = isLow
        ? clamp(height - 8, 16, Math.min(64, wanted))
        : clamp(room, Math.min(24, wanted), wanted);

      const make = (tag, css, parent) => {
        const node = document.createElement(tag);
        node.style.cssText = css;
        parent?.append(node);
        return node;
      };
      const place = isPage ? "position:fixed;z-index:2147482000" : "position:absolute;z-index:5";
      const background = options.background || "var(--fx-back, Canvas)";
      root = make(
        "div",
        `${place};inset:0;box-sizing:border-box;overflow:hidden;border-radius:inherit;` +
          "display:flex;align-items:center;" +
          (isLow
            ? `gap:${width < 360 ? 8 : 16}px;padding:4px ${width < 360 ? 8 : 16}px;text-align:start;`
            : "flex-direction:column;justify-content:center;gap:8px;padding:16px;text-align:center;") +
          `font:14px/21px "Noto Sans JP",system-ui,sans-serif;` +
          `background:${background};color:inherit`,
      );
      picture = make("canvas", `flex:none;width:${size}px;height:${size}px`, root);
      g = picture.getContext("2d");
      picture.setAttribute("role", "progressbar");
      picture.setAttribute("aria-label", label || "読み込み中");

      const texts = make("div", isLow ? "min-width:0" : "display:contents", root);
      line = make(
        "div",
        `display:${label ? "block" : "none"};font-weight:700;` +
          (isLow ? "white-space:nowrap;overflow:hidden;text-overflow:ellipsis" : ""),
        texts,
      );
      line.textContent = label;
      const foot = isLow
        ? root
        : make(
            "div",
            `flex:none;display:grid;gap:8px;justify-items:center;align-content:start;min-height:${reserved}px`,
            root,
          );
      buttons = make(
        "div",
        `display:none;flex:none;gap:8px;${isLow ? "margin-inline-start:auto" : ""}`,
        foot,
      );
      note = make("div", "display:none", isLow ? texts : foot);
    }
    const frameSize = () =>
      isPage ? [innerWidth, innerHeight] : [el.clientWidth, el.clientHeight];
    // スマホを横向きにしたときなど、枠の大きさが変わったら配置し直す
    function fit() {
      const [width, height] = frameSize();
      if (!root || isOver || !width || !height || fittedSize === `${width}x${height}`) return;
      const focused = [...buttons.children].indexOf(document.activeElement);
      const hadButtons = buttons.childElementCount > 0;
      const noteText = note.textContent;
      root.remove();
      build();
      el.append(root);
      stickToScroll();
      if (hadButtons) showButtons();
      if (noteText) writeNote();
      if (focused >= 0) (buttons.children[focused] || buttons.lastChild)?.focus();
      paint();
    }
    const resizing = new ResizeObserver(fit);
    // 枠の中がスクロールしていても、表示されている範囲を覆う
    function stickToScroll() {
      if (isPage || !root) return;
      root.style.translate = `${el.scrollLeft}px ${el.scrollTop}px`;
    }
    el.addEventListener("scroll", stickToScroll, { passive: true });

    function addButton(text, onPress) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.style.cssText = `font:inherit;min-height:${buttonHeight}px;margin:0;padding:0 16px;white-space:nowrap;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer`;
      button.onclick = onPress;
      buttons.append(button);
      buttons.style.display = "flex";
      return button;
    }
    function showButtons() {
      if (isOver || options.controls === false) return;
      if (hasToggle) {
        const name = () => (isStill ? "動きを再生" : "動きを停止");
        const toggle = addButton(name(), () => {
          isStill = !isStill;
          toggle.textContent = name();
          startLoop();
        });
      }
      if (options.onCancel)
        addButton("キャンセル", () => {
          close();
          options.onCancel();
        });
    }
    function writeNote() {
      note.textContent = LONG_TEXT;
      if (hasNote) note.style.display = "block";
    }
    function showNote() {
      if (isOver) return;
      writeNote();
      say(LONG_TEXT, hostOf(el));
    }

    function paint() {
      const box = boxOf(picture);
      if (box.bottom < 0 || box.top > innerHeight) return; // 画面の外では描かない
      const density = Math.min(2, devicePixelRatio || 1);
      const width = Math.round(picture.clientWidth * density);
      const height = Math.round(picture.clientHeight * density);
      if (picture.width !== width || picture.height !== height) {
        picture.width = width;
        picture.height = height;
      }
      g.setTransform(density, 0, 0, density, 0, 0);
      g.clearRect(0, 0, width, height);
      drawCube(g, {
        width: width / density,
        height: height / density,
        t: isStill && !t ? 1100 : t, // 最初から停止しておくときに表示する場面
        colors,
        ending,
      });
    }
    function startLoop() {
      if (isStill && ending == null) return paint();
      cancelAnimationFrame(frame);
      lastTime = performance.now();
      frame = requestAnimationFrame(loop);
    }
    function loop(now) {
      if (!root || (isStill && ending == null)) return;
      if (!root.isConnected) return close(); // 枠ごと削除された
      const elapsed = clamp(now - lastTime, 0, 50) * settings.rate;
      lastTime = now;
      t += elapsed;
      if (ending != null) ending = Math.min(1, ending + elapsed / 256);
      paint();
      if (ending === 1) onEnded();
      else frame = requestAnimationFrame(loop);
    }

    function close() {
      if (isClosed) return;
      isClosed = isOver = true;
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      onEnded?.();
      el.removeEventListener("scroll", stickToScroll);
      removeEventListener("resize", fit);
      resizing.disconnect();
      if (loads.get(el) === api) loads.delete(el);
      if (!isPage) el.removeAttribute("aria-busy");
      for (const node of covered) node.inert = false;
      covered = [];
      if (!root) return;
      const isFocusLost =
        root.contains(document.activeElement) || document.activeElement === document.body;
      root.remove();
      root = null;
      el.style.position = before.position;
      el.style.minHeight = before.minHeight;
      if (isFocusLost && focusBefore?.isConnected) focusBefore.focus({ preventScroll: true });
    }
    async function done(text = "読み込みました。") {
      if (isOver) return;
      if (!shownAt || document.hidden) {
        if (shownAt) say(text, hostOf(el));
        return close();
      }
      isOver = true;
      timers.forEach(clearTimeout);
      // 表示してすぐに消えるちらつきを防ぐ
      await sleep(Math.max(0, 512 - (performance.now() - shownAt)) / settings.rate);
      if (!root) return;
      buttons.style.visibility = note.style.visibility = "hidden";
      say(text, hostOf(el));
      if (document.hidden) return close();
      if (isCalm()) {
        await animate(root, { opacity: [1, 0] }, { duration: 256, fill: "forwards" });
        return close();
      }
      line.style.visibility = "hidden";
      isStill = false;
      ending = 0;
      const ended = new Promise((resolve) => (onEnded = resolve));
      startLoop();
      // アニメーションが開ききる前に薄くしはじめ、256ms で内容を表示する
      const fade = root.animate(
        { opacity: [1, 0] },
        { duration: 128, delay: 128, fill: "forwards" },
      );
      fade.playbackRate = settings.rate;
      await Promise.race([ended, sleep(256 / settings.rate + 512)]);
      close();
    }

    const api = {
      done,
      close,
      get shown() {
        return shownAt > 0;
      },
    };
    loads.set(el, api);
    return api;
  }

  window.UIFX = Object.assign(settings, { split, band, load });
})();
