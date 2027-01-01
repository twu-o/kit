/* ナビゲーションとツールバーのデモ 13 種。みぞ・スライダー・動きは plastic-ui.js、ここは配置と画面の内容だけ */
{
  const P = PlasticUI;
  const { icon, scene, stamp, $, NAMES, COLORS } = Art;
  const { clamp, ENDS } = P.kit;
  let ready = false;

  // ── 部品と画面の組み立て ──
  // みぞ。items は [アイコン, 名前, 件数]。名前は、読み上げと長押しのツールチップに使う
  // color（COLORS の番号）を渡すと、その画面の主要な部品として色が付く
  const grooveHtml = (id, label, items, { vertical, radio, color, names, cls = "" } = {}) =>
    `<div class="dent groove ${vertical ? "vt" : ""} ${color === undefined ? "" : "tint"} ${cls}" id="${id}"
      ${color === undefined ? "" : `style="--chip:${COLORS[color][1]}"`}
      role="${radio ? "radiogroup" : "navigation"}" aria-label="${label}">${items
        .map(
          ([name, text, count]) =>
            `<button type="button" class="it" ${radio ? 'role="radio"' : ""} aria-label="${text}${count ? `、新着${count}件` : ""}">
              ${icon(name)}${names ? `<span>${text}</span>` : ""}${count ? `<em class="n">${count}</em>` : ""}</button>`,
        )
        .join("")}</div>`;
  const key = (id, name, label, cls = "", more = "") =>
    `<button type="button" class="dent key sq ${cls}" id="${id}" aria-label="${label}" ${more}>${icon(name)}</button>`;
  // 元に戻す・削除のボタン。周囲の円が閉じるまで押し続けると実行する
  const hold = (id, name, label, cls = "") =>
    `<div class="hold fit"><button type="button" class="dent key ${cls}" id="${id}" aria-label="${label}">${icon(name)}</button></div>`;

  const rows = (list) =>
    `<ul class="rows">${list
      .map(
        ([k, title, note, extra = ""]) =>
          `<li>${k === null ? "" : `<span class="th">${scene(k)}</span>`}<div><b>${title}</b><small>${note}</small></div>${extra}</li>`,
      )
      .join("")}</ul>`;
  const tiles = (list) =>
    `<ul class="tiles">${list
      .map(
        ([k, title, note]) =>
          `<li><div class="big">${scene(k)}</div><b>${title}</b>${note ? `<small>${note}</small>` : ""}</li>`,
      )
      .join("")}</ul>`;
  const bars = (color, values, isOn, labels) =>
    `<div style="--chip:${COLORS[color][1]}"><div class="bars">${values
      .map((v, i) => `<i class="${isOn(i) ? "y" : ""}" style="height:${v}%"></i>`)
      .join("")}</div><div class="${labels.length === values.length ? "each" : ""}">${labels
      .map((text) => `<span>${text}</span>`)
      .join("")}</div></div>`;

  // 画面の内容は、チップの移動が終わるころに切り替える
  function swap(page, html, direction = 0, ms = 0) {
    clearTimeout(page.timer);
    const put = () => {
      page.innerHTML = html;
      page.scrollTop = 0;
      if (ready && !P.calm)
        page.animate([{ translate: `${direction * 20}px 0`, opacity: 0 }, {}], {
          duration: 192,
          easing: "cubic-bezier(.1,.5,.5,1)",
        });
    };
    if (ready && ms && !P.calm) page.timer = setTimeout(put, ms * 0.8);
    else put();
  }
  function nav(page, dock, id, label, items, pages, options = {}) {
    dock.insertAdjacentHTML("afterbegin", grooveHtml(id, label, items, options));
    const show = (k, ms, direction) => swap(page, pages[k](), direction, ms);
    const groove = P.groove($(id), { pick: show, again: options.again });
    show(groove.at);
    return { groove, show };
  }
  for (const [id, name] of [
    ["tug", "grip"],
    ["back", "undo"],
    ["fold", "fold"],
    ["zi", "plus"],
    ["zo", "minus"],
    ["here", "here"],
    ["tab12", "left"],
    ["cmp8", "cmp"],
    ["rs8", "rot"],
  ])
    $(id).innerHTML = icon(name);

  // ── 1 上下左右に移動できる ──
  {
    $("dock")
      .querySelector(".tug")
      .insertAdjacentHTML(
        "afterend",
        grooveHtml(
          "tool",
          "描画ツール",
          [
            ["pen", "ペン"],
            ["marker", "マーカー"],
            ["eraser", "消しゴム"],
            ["stamp", "スタンプ"],
          ],
          { radio: true },
        ),
      );
    const stage = $("stage");
    const bar = $("dock");
    const tug = $("tug");
    const box = $("tool");
    const canvas = $("cv");
    const c = canvas.getContext("2d");
    let tool = 0;
    let color = 0;
    const groove = P.groove(box, { pick: (k) => (tool = k) });

    // 描いた線。位置は高さを 1 とした座標で持つので、ウィンドウの大きさが変わっても形は変わらない
    // k = ツール（ペン・マーカー・消しゴム・スタンプ）、c = 色（-1 は文字の色）、p = 点の配列、u = 利用者が描いた線
    const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    const strokes = [
      {
        k: 1,
        c: 2,
        p: line(28, (t) => [0.3 + 0.075 * Math.cos(t * 6.6), -0.27 + 0.075 * Math.sin(t * 6.6)]),
      },
      {
        k: 0,
        c: -1,
        p: [
          [-1.2, 0.06],
          [-0.86, -0.12],
          [-0.68, -0.02],
          [-0.4, -0.24],
          [-0.2, -0.06],
          [-0.06, -0.14],
          [0.2, 0.04],
          [0.46, -0.03],
          [0.78, -0.13],
          [1.2, 0.05],
        ],
      },
      { k: 1, c: 5, p: line(80, (t) => [-1.2 + 2.4 * t, 0.17 + 0.014 * Math.sin(t * 46)]) },
      { k: 1, c: 5, p: line(80, (t) => [-1.2 + 2.4 * t, 0.26 + 0.014 * Math.sin(t * 46 + 2)]) },
      {
        k: 0,
        c: 0,
        p: [
          [-0.2, 0.09],
          [-0.17, 0.14],
          [-0.02, 0.14],
          [0.02, 0.09],
          [-0.2, 0.09],
        ],
      },
      {
        k: 0,
        c: 0,
        p: [
          [-0.1, 0.09],
          [-0.1, -0.07],
          [-0.01, 0.06],
          [-0.1, 0.06],
        ],
      },
      {
        k: 0,
        c: -1,
        p: line(12, (t) => [0.02 + 0.05 * t, -0.3 - 0.02 * Math.abs(Math.sin(t * 6.28))]),
      },
      {
        k: 0,
        c: -1,
        p: line(12, (t) => [-0.12 + 0.04 * t, -0.35 - 0.016 * Math.abs(Math.sin(t * 6.28))]),
      },
      ...[
        [0, 0.17, 0.1],
        [2, 0.235, 0.1],
        [4, 0.3, 0.1],
        [1, 0.2025, 0.035],
        [6, 0.2675, 0.035],
        [9, 0.235, -0.03],
      ].map(([ink, x, y]) => ({ k: 3, c: ink, p: [[x, y]] })),
    ];
    function paint(s, W, H) {
      const p = s.p.map(([x, y]) => [W / 2 + x * H, H / 2 + y * H]);
      const ink = s.c < 0 ? getComputedStyle(stage).color : COLORS[s.c][1];
      c.globalCompositeOperation = s.k === 2 ? "destination-out" : "source-over";
      c.globalAlpha = s.k === 1 ? 0.6 : 1;
      c.beginPath();
      if (s.k === 3) {
        const z = 0.058 * H;
        c.fillStyle = ink;
        c.roundRect(p[0][0] - z / 2, p[0][1] - z / 2, z, z, z * 0.2);
        c.fill();
        return;
      }
      c.strokeStyle = ink;
      c.lineWidth = [0.0085, 0.042, 0.07][s.k] * H;
      c.moveTo(...p[0]);
      if (p.length === 1) c.lineTo(p[0][0] + 0.1, p[0][1]);
      else if (p.length < 8 && s.c >= 0 && !s.u) for (const q of p.slice(1)) c.lineTo(...q);
      else {
        for (let i = 1; i < p.length - 1; i++)
          c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        c.lineTo(...p.at(-1));
      }
      c.stroke();
    }
    function draw() {
      const [W, H] = [stage.clientWidth, stage.clientHeight];
      const ratio = Math.min(3, devicePixelRatio || 1);
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.lineCap = c.lineJoin = "round";
      for (const s of strokes) paint(s, W, H);
      P.lock($("back"), !strokes.length && "元に戻す操作がありません");
    }
    // テーマが変わったら、文字の色の線を描き直す
    new MutationObserver(() => setTimeout(draw, 288)).observe(document.documentElement, {
      attributeFilter: ["class"],
    });

    let now = null;
    const spot = (e) => {
      const r = canvas.getBoundingClientRect();
      return [
        (e.clientX - r.left - r.width / 2) / r.height,
        (e.clientY - r.top - r.height / 2) / r.height,
      ];
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      canvas.setPointerCapture(e.pointerId);
      now = { id: e.pointerId, s: { k: tool, c: color, p: [spot(e)], u: true } };
      strokes.push(now.s);
      Art.last.undo = undo;
      if (tool === 3) P.clack();
      draw();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (now?.id !== e.pointerId) return;
      if (now.s.k === 3) now.s.p = [spot(e)];
      else for (const v of e.getCoalescedEvents?.() || [e]) now.s.p.push(spot(v));
      draw();
    });
    for (const type of ENDS) canvas.addEventListener(type, () => (now = null));
    function undo() {
      if (!strokes.pop()) return;
      draw();
      P.tell("元に戻しました");
    }
    const showColor = () => {
      $("ink").style.setProperty("--own", COLORS[color][1]);
      $("ink").setAttribute("aria-label", `色：${COLORS[color][0]}。押すと次の色`);
      $("ink").dataset.name = COLORS[color][0];
    };
    showColor();
    $("ink").addEventListener("click", () => {
      color = (color + 1) % COLORS.length;
      showColor();
    });
    P.hold($("back").parentNode, { done: undo });

    const NAME = { b: "下", l: "左", t: "上", r: "右" };
    const NEXT = { b: "l", l: "t", t: "r", r: "b" };
    let edge = "b";
    let along = null; // 端に沿った位置。null なら中央
    const upright = (e) => e === "l" || e === "r";
    const at = (x, y) => (bar.style.transform = `translate(${x}px,${y}px)`);
    function turn(e) {
      bar.classList.toggle("up", upright(e));
      box.classList.toggle("vt", upright(e));
      box.setAttribute("aria-orientation", upright(e) ? "vertical" : "horizontal");
      groove.put();
    }
    function place() {
      const [W, H, w, h] = [
        stage.clientWidth,
        stage.clientHeight,
        bar.offsetWidth,
        bar.offsetHeight,
      ];
      const M = 10;
      const up = upright(edge);
      const [length, size] = up ? [H, h] : [W, w];
      const mid = (length - size) / 2;
      let s = along === null ? mid : clamp(along, M, Math.max(M, length - size - M));
      if (Math.abs(s - mid) < 20) s = mid;
      if (up) at(edge === "l" ? M : W - w - M, s);
      else at(s, edge === "t" ? M : H - h - M);
    }
    function dockTo(e, position = null) {
      P.fly(bar, () => {
        edge = e;
        along = position;
        turn(e);
        place();
      });
      P.tell(`ツールバーは${NAME[e]}にあります`);
    }
    const tugAt = () => [
      tug.offsetLeft + tug.offsetWidth / 2,
      tug.offsetTop + tug.offsetHeight / 2,
    ];
    bar.addEventListener("pointerdown", (e) => {
      if (e.button || e.target.closest(".groove, .hold, .key:not(.tug)")) return;
      bar.setPointerCapture(e.pointerId);
      const area = stage.getBoundingClientRect();
      const t = tug.getBoundingClientRect();
      // つまみの、つかんだ位置と中央のずれ
      const grab = [e.clientX - t.left - t.width / 2, e.clientY - t.top - t.height / 2];
      const onTug = !!e.target.closest(".tug");
      let moved = false;
      let loose = false; // どの端からも離れている
      let base = null;
      const distance = (x, y) => ({ l: x, r: area.width - x, t: y, b: area.height - y });
      const closest = (d) => Object.keys(d).reduce((a, b) => (d[b] < d[a] ? b : a));
      // その端に付けたとき、つまみが指の下に来る位置
      function startOn(side, x, y) {
        turn(side);
        const [tx, ty] = tugAt();
        const s = upright(side) ? y - grab[1] - ty : x - grab[0] - tx;
        turn(edge);
        return s;
      }
      const toFinger = (x, y) => {
        const [tx, ty] = tugAt();
        at(x - grab[0] - tx, y - grab[1] - ty);
      };
      function move(v) {
        if (v.pointerId !== e.pointerId) return;
        if (!moved && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 5) return;
        moved = true;
        const [x, y] = [v.clientX - area.left, v.clientY - area.top];
        const d = distance(x, y);
        const side = closest(d);
        if (loose) {
          if (d[side] < 56) {
            loose = false;
            base = d[side];
            bar.classList.remove("lift");
            dockTo(side, startOn(side, x, y));
          } else toFinger(x, y);
          return;
        }
        base ??= d[edge];
        const away = d[edge] - base;
        if (side !== edge && d[side] < 44 && away > 56) {
          base = d[side];
          dockTo(side, startOn(side, x, y));
        } else if (away > 76) {
          loose = true;
          bar.classList.add("lift");
          P.clack(0.6);
          P.fly(bar, () => toFinger(x, y), 96);
        } else {
          along = startOn(edge, x, y);
          place();
          const q = P.calm ? 0 : clamp(away * 0.24, -4, 20);
          bar.style.translate = { b: `0 ${-q}px`, t: `0 ${q}px`, l: `${q}px 0`, r: `${-q}px 0` }[
            edge
          ];
        }
      }
      function end(v) {
        if (v.pointerId !== e.pointerId) return;
        bar.removeEventListener("pointermove", move);
        for (const type of ENDS) bar.removeEventListener(type, end);
        bar.classList.remove("lift");
        const [x, y] = [v.clientX - area.left, v.clientY - area.top];
        if (!moved) {
          if (onTug && v.type === "pointerup") dockTo(NEXT[edge]);
        } else if (loose) {
          const side = closest(distance(x, y));
          dockTo(side, startOn(side, x, y));
        } else P.fly(bar, () => {}, 128);
      }
      bar.addEventListener("pointermove", move);
      for (const type of ENDS) bar.addEventListener(type, end);
    });
    tug.addEventListener("click", (e) => e.detail === 0 && dockTo(NEXT[edge]));
    tug.addEventListener("keydown", (e) => {
      const side = { ArrowDown: "b", ArrowUp: "t", ArrowLeft: "l", ArrowRight: "r" }[e.key];
      if (!side) return;
      e.preventDefault();
      if (side !== edge) dockTo(side);
    });
    new ResizeObserver(() => {
      along = null;
      place();
      draw();
    }).observe(stage);
    turn("b");
    place();
  }

  // ── 2 つながったみぞ ──
  nav(
    $("p2"),
    $("d2"),
    "n2",
    "音楽",
    [
      ["home", "ホーム"],
      ["find", "検索"],
      ["heart", "好き"],
      ["list", "一覧"],
      ["me", "自分"],
    ],
    [
      () =>
        `<h4>きょうの1曲</h4><div class="big">${scene(2)}</div><p class="song"><b>ゆうひの帰り道</b><small>00:03:42　ギターと波の音</small></p>${rows(
          [
            [5, "こもれび", "00:04:10　ピアノ"],
            [3, "さいごのバス", "00:02:58　夜の町の音"],
          ],
        )}`,
      () => `<h4>検索</h4>${tiles([0, 1, 4, 5, 6, 7].map((k) => [k, NAMES[k]]))}`,
      () =>
        `<h4>好きな曲</h4>${rows([
          [2, "ゆうひの帰り道", "00:03:42"],
          [4, "三日月", "00:05:06"],
          [6, "チューリップ", "00:02:31"],
          [0, "白い帆", "00:03:55"],
          [7, "雪の日の家", "00:04:24"],
        ])}`,
      () =>
        `<h4>一覧</h4>${tiles([
          [5, "朝の散歩", "12曲"],
          [3, "帰りの電車", "18曲"],
          [4, "ねる前", "9曲"],
          [0, "夏の旅", "24曲"],
        ])}`,
      () =>
        `<h4>今週聴いた時間</h4><p class="large n">04:12:00</p>${bars(0, [40, 62, 28, 75, 50, 96, 58], () => true, [..."月火水木金土日"])}`,
    ],
    { color: 0 },
  );

  // ── 3 選択した項目が広がる ──
  const goalDays = [1, 2, 4, 5, 7, 8, 9, 12, 15, 16, 18, 19, 20, 21, 24, 25, 26, 28];
  nav(
    $("p3"),
    $("d3"),
    "n3",
    "歩数",
    [
      ["sun", "きょう"],
      ["week", "週"],
      ["cal", "月"],
      ["flag", "目標"],
    ],
    [
      () =>
        `<h4>きょう</h4><p class="large">8,240<small>歩</small></p><small>目標まで、あと1,760歩</small>${bars(4, [4, 12, 46, 22, 8, 30, 64, 38, 20, 52, 88, 34], (i) => i < 11, ["6時", "12時", "18時"])}${rows(
          [
            [null, "5.9 km", "歩いた距離"],
            [null, "01:18:00", "歩いた時間"],
          ],
        )}`,
      () =>
        `<h4>この1週間</h4><p class="large">7,615<small>歩 / 日</small></p><small>先週より420歩多い</small>${bars(4, [70, 56, 82, 48, 90, 100, 74], () => true, [..."木金土日月火水"])}`,
      () =>
        `<h4>2026年12月</h4><small>色が付いた日は、目標を達成した日</small><div class="cal" style="--chip:${COLORS[4][1]}">${[..."月火水木金土日"].map((d) => `<span class="z">${d}</span>`).join("")}<span class="z"></span>${Array.from({ length: 30 }, (_, i) => `<span class="${goalDays.includes(i) ? "y" : ""}">${i + 1}</span>`).join("")}</div>`,
      () =>
        `<h4>目標</h4><p class="large">10,000<small>歩 / 日</small></p><small>達成した日は18日</small>${rows(
          [
            [1, "山の上まで", "あと12 km"],
            [0, "海まで", "着きました"],
            [5, "森を1周", "着きました"],
          ],
        )}`,
    ],
    { color: 4, names: true, cls: "spread" },
  );

  // ── 4 作成ボタン付き ──
  {
    $("d4").innerHTML = key(
      "mk4",
      "plus",
      "メモを作成",
      "round goal",
      `style="--chip:${COLORS[1][1]}"`,
    );
    // [題名, 内容, 星付き, 予定]
    const memos = [
      ["買うもの", "牛乳、たまご、電池を4本", 1],
      ["灯台の写真", "16:30ごろの光がきれい", 1],
      ["歯医者", "2027-01-08 10:30:00", 0, 1],
      ["本の感想", "3章まで。続きは電車で", 0],
      ["引っこしの箱", "あと6箱。台所から始める", 0, 1],
    ];
    let count = 0;
    const show = (title, list) =>
      `<h4>${title}</h4>${list.length ? rows(list.map(([t, s, star]) => [null, t, s, star ? icon("star") : ""])) : "<p>まだありません</p>"}`;
    const all = () => show("メモ", memos);
    const { groove } = nav(
      $("p4"),
      $("d4"),
      "n4",
      "メモ",
      [
        ["list", "すべて"],
        ["star", "星つき"],
        ["cal", "予定"],
      ],
      [
        all,
        () =>
          show(
            "星つき",
            memos.filter((m) => m[2]),
          ),
        () =>
          show(
            "予定",
            memos.filter((m) => m[3]),
          ),
      ],
    );
    $("mk4").addEventListener("click", () => {
      memos.unshift([`新しいメモ${++count > 1 ? ` ${count}` : ""}`, stamp(), 0]);
      const add = () => {
        $("p4").innerHTML = all();
        $("p4").scrollTop = 0;
        if (P.calm) return;
        const first = $("p4").querySelector("li");
        const easing = "cubic-bezier(.2,.4,.2,1)";
        first.parentNode.animate([{ translate: "0 -68px" }, {}], { duration: 192, easing });
        first.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 192 });
      };
      if (!groove.at) return add();
      groove.select(0);
      setTimeout(add, 256);
    });
  }

  // ── 5 スクロールで縮む ──
  {
    const page = $("p5");
    const bar = $("d5");
    const feed = (title, list) =>
      `<h4>${title}</h4><ul class="feed">${list.map(([k, t, s]) => `<li><div class="big">${scene(k)}</div><b>${t}</b><small>${s}</small></li>`).join("")}</ul>`;
    let last = 0;
    const shrink = (on) => bar.classList.toggle("min", on);
    nav(
      page,
      bar,
      "n5",
      "写真",
      [
        ["photo", "新着"],
        ["up", "人気"],
        ["keep", "保存"],
        ["find", "検索"],
      ],
      [
        () =>
          feed("新着", [
            [1, "朝の稜線", stamp(316)],
            [6, "花だんの続き", stamp(4021)],
            [3, "橋の上から", stamp(11258)],
            [7, "初雪", stamp(90061)],
          ]),
        () =>
          feed("人気", [
            [2, "16時28分", stamp(81250)],
            [4, "窓の明かり", stamp(175013)],
            [0, "風の強い日", stamp(362217)],
          ]),
        () =>
          feed("保存", [
            [5, "森の入口", stamp(613442)],
            [7, "初雪", stamp(90061)],
          ]),
        () => `<h4>検索</h4>${tiles(NAMES.map((name, k) => [k, name]))}`,
      ],
      { color: 6, again: () => shrink(false) },
    );
    page.addEventListener(
      "scroll",
      () => {
        const y = page.scrollTop;
        const d = y - last;
        if (y < 8) shrink(false);
        else if (Math.abs(d) > 6) shrink(d > 0);
        else return;
        last = y;
      },
      { passive: true },
    );
  }

  // ── 6 横スクロール ──
  {
    const says = [
      "波の高さ0.5 m。船が出ています",
      "頂上は2度。空気が澄んでいます",
      "日の入りは16時34分",
      "今夜は23時まで明かりがつきます",
      "月は21時に真南へ",
      "小道は歩けます。ぬかるみに注意",
      "チューリップが見ごろです",
      "今年一番の積雪です",
    ];
    $("p6").innerHTML =
      `${NAMES.map((_, k) => `<div class="view6">${scene(k)}</div>`).join("")}<div class="say6"><b id="t6"></b><small id="s6"></small></div>`;
    const views = [...$("p6").querySelectorAll(".view6")];
    const show = (k) => {
      views.forEach((el, i) => el.classList.toggle("on", i === k));
      $("t6").textContent = NAMES[k];
      $("s6").textContent = says[k];
    };
    P.rail($("belt"), {
      items: ["wave", "mount", "set", "city", "moon", "tree", "flower", "snow"].map((name) =>
        icon(name),
      ),
      labels: NAMES,
      pick: show,
    });
    show(0);
  }

  // ── 7 選択するとツールに変わる ── 見出しの位置が、選択した件数とツールになる。元に戻すボタンは、常にナビゲーションの右に置く
  {
    // k = アイコン、i = 番号、fav = お気に入り
    let photos = [2, 0, 6, 1, 3, 5, 4, 7, 2, 6, 0, 1].map((k, i) => ({
      k,
      i,
      fav: i === 1 || i === 4,
    }));
    let nextId = photos.length;
    let before = null; // 1 つ前の写真の並び
    const picked = new Set([2, 5]);
    const page = $("p7");
    $("hd7").innerHTML =
      `<label class="ck" id="al7"><input class="vh" type="checkbox" aria-label="全部を選択"><span class="dent key sq"></span></label><h4 id="h7" role="status"></h4><div id="tl7" role="toolbar" aria-label="選んだ写真">${key("fv7", "heart", "お気に入り")}${key("cp7", "copy", "複製")}${hold("dl7", "trash", "削除", "deep")}</div>`;
    $("d7").insertAdjacentHTML("beforeend", hold("un7", "undo", "元に戻す"));
    const whole = $("al7").firstElementChild;
    const TITLES = ["写真", "お気に入り", "アルバム"];
    const listOf = (k) => (k === 1 ? photos.filter((p) => p.fav) : photos);
    const grid = (list) =>
      list.length
        ? `<div class="shots" style="--chip:${COLORS[5][1]}">${list
            .map((p) => {
              const on = picked.has(p.i);
              return `<button type="button" class="dent key shot" style="--p:${+on}" data-i="${p.i}" aria-pressed="${on}" aria-label="${NAMES[p.k]}の写真${p.fav ? "、お気に入り" : ""}" data-names="off"><span class="big">${scene(p.k)}</span>${icon("check", "pick")}${p.fav ? icon("heart", "fav") : ""}</button>`;
            })
            .join("")}</div>`
        : "<p>まだありません</p>";
    const kinds = () => [...new Set(photos.map((p) => p.k))];
    const { groove, show } = nav(
      page,
      $("d7"),
      "n7",
      "写真",
      [
        ["photo", "写真"],
        ["heart", "お気に入り"],
        ["map", "アルバム"],
      ],
      [
        () => grid(listOf(0)),
        () => grid(listOf(1)),
        () =>
          tiles(kinds().map((k) => [k, NAMES[k], `${photos.filter((p) => p.k === k).length}枚`])),
      ],
      { color: 5, again: () => {} },
    );
    function state() {
      const n = picked.size;
      const list = listOf(groove.at);
      $("h7").textContent = n ? `${n}枚を選択中` : TITLES[groove.at];
      $("hd7").classList.toggle("on", !!n);
      $("al7").classList.toggle("off", groove.at === 2);
      whole.checked = n > 0 && list.every((p) => picked.has(p.i));
      P.sync($("hd7"));
      P.lock($("un7"), !before && "元に戻す操作がありません");
    }
    // 写真を変えて、スクロールの位置を保ったまま描き直す
    function draw() {
      const y = page.scrollTop;
      const r = ready;
      ready = false;
      show(groove.at);
      ready = r;
      page.scrollTop = y;
      state();
    }
    function edit(change) {
      before = photos.map((p) => ({ ...p }));
      change();
      picked.clear();
      Art.last.undo = undo;
      draw();
    }
    function undo() {
      if (!before) return;
      photos = before;
      before = null;
      picked.clear();
      draw();
      P.tell("元に戻しました");
    }
    page.addEventListener("click", (e) => {
      const shot = e.target.closest(".shot");
      if (!shot) return;
      const i = +shot.dataset.i;
      if (P.press(shot)) picked.add(i);
      else picked.delete(i);
      state();
    });
    whole.addEventListener("change", () => {
      const list = listOf(groove.at);
      if (whole.checked) for (const p of list) picked.add(p.i);
      else picked.clear();
      draw();
    });
    // 表示する分類を変えたら、選択を解除する
    $("n7").addEventListener("click", () => setTimeout(state, 0));
    $("fv7").addEventListener("click", () =>
      edit(() => {
        const list = photos.filter((p) => picked.has(p.i));
        const fav = !list.every((p) => p.fav);
        for (const p of list) p.fav = fav;
      }),
    );
    $("cp7").addEventListener("click", () =>
      edit(() => {
        photos = photos.flatMap((p) => (picked.has(p.i) ? [p, { ...p, i: nextId++ }] : [p]));
      }),
    );
    P.hold($("dl7").parentNode, {
      done() {
        const n = picked.size;
        edit(() => (photos = photos.filter((p) => !picked.has(p.i))));
        P.notice.show({ words: `${n}枚を削除しました`, kind: "good" });
      },
    });
    P.hold($("un7").parentNode, { done: undo });
    P.init($("hd7"));
    state();
  }

  // ── 8 左で選び、右で調整 ──
  {
    const items = [
      ["sun", "明るさ"],
      ["half", "濃淡"],
      ["drop", "鮮やかさ"],
      ["fire", "暖かさ"],
      ["blur", "ぼかし"],
    ];
    const START = [0.5, 0.5, 0.5, 0.5, 0];
    const values = [0.56, 0.5, 0.5, 0.5, 0];
    let k = 0;
    $("d8").innerHTML = grooveHtml("n8", "調整する項目", items, { vertical: true, radio: true });
    $("p8").innerHTML = scene(6);
    const picture = $("p8").firstElementChild;
    const look = ([light, contrast, vivid, warm, blur] = values) => {
      const w = (warm - 0.5) * 2;
      picture.style.filter = `brightness(${0.3 + light * 1.4}) contrast(${0.3 + contrast * 1.4}) saturate(${vivid * 2}) blur(${(blur * 10).toFixed(1)}px)`;
      $("p8w").style.background = w > 0 ? "#ff8a1f" : "#1f7bff";
      $("p8w").style.opacity = Math.abs(w) * 0.8;
    };
    const number = (v) => {
      if (k === 4) return `${Math.round(v * 100)}`;
      const n = Math.round((v - 0.5) * 100);
      return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0";
    };
    const label = () => ($("o8").textContent = number(values[k]));
    const slider = P.vfader($("f8"), {
      value: values[0],
      stops: [0, 0.5, 1],
      text: number,
      input(v) {
        values[k] = v;
        look();
        label();
      },
    });
    function sync(ms) {
      $("f8").setAttribute("aria-label", items[k][1]);
      $("f8").classList.toggle("half", k < 4);
      slider.set(values[k], ms);
      label();
    }
    P.groove($("n8"), {
      pick(n, ms) {
        k = n;
        sync(ms);
      },
    });
    sync();
    look();
    // 押している間だけ、元の写真
    const compare = $("cmp8");
    const isKey = (e) => e.key === " " || e.key === "Enter";
    compare.addEventListener("pointerdown", () => look(START));
    compare.addEventListener("keydown", (e) => isKey(e) && look(START));
    for (const type of [...ENDS, "pointerleave", "blur", "keyup"])
      compare.addEventListener(type, () => look());
    P.hold($("rs8").parentNode, {
      done() {
        values.splice(0, 5, ...START);
        sync(192);
        look();
        P.tell("初期値に戻しました");
      },
    });
  }

  // ── 9 折りたためるサイドバー ──
  {
    // フォルダーごとのメール: [差出人, 件名, 本文, アイコン]
    const boxes = [
      [
        [
          "図書館",
          "予約の本が届きました",
          "「海辺の灯台」をお取り置きしています。2027-01-07までに、2階の受付へお越しください。年末と年始は、2027-01-03までお休みです。",
          0,
        ],
        [
          "花だんの会",
          "球根を植える日",
          "土曜の10時に、広場の花だんに集まります。軍手とスコップは用意してあります。雨のときは日曜にします。",
          6,
        ],
        [
          "自転車店",
          "修理が終わりました",
          "ブレーキの線と後ろのタイヤを替えました。お店は19時まで開いています。",
          3,
        ],
        ["山小屋", "冬の道のご案内", "上の道は雪のため閉まっています。下の森の道は歩けます。", 7],
      ],
      [
        [
          "写真の会",
          "夕日の写真について",
          "16時28分に撮った1枚を送ります。大きいサイズが必要なら",
          2,
        ],
        ["山小屋", "2人で泊まりたいです", "2027-01-16の夜に", 1],
      ],
      [
        ["図書館", "本を延ばしたいです", "借りている2冊を、もう1週間延ばせますか。", 5],
        ["花だんの会", "土曜は行けます", "10時に行きます。水やりのじょうろを持っていきます。", 6],
      ],
      [["写真の会", "次の集まり", "次は夜の町を撮ります。三脚があると便利です。", 3]],
      [["家具店", "冬のセール", "いすと机が2割引きです。", 4]],
    ];
    const side = $("sb");
    side.insertAdjacentHTML(
      "beforeend",
      grooveHtml(
        "n9",
        "箱",
        [
          ["inbox", "受信", 4],
          ["pen", "下書き"],
          ["send", "送信済み"],
          ["star", "星つき"],
          ["trash", "ごみ箱"],
        ],
        { vertical: true, color: 4, names: true },
      ),
    );
    const read = ([from, title, body, k]) =>
      `<h4>${title}</h4><small>${from}</small><p>${body.replace(/\d{4}-\d\d-\d\d/g, "<time>$&</time>")}</p><div class="big">${scene(k)}</div>`;
    // 未読のメール。開いたものから 1 つずつ減らす
    const unread = new Set(boxes[0].map((_, i) => i));
    function see(b, k) {
      if (b || !unread.delete(k)) return;
      const box = $("n9").querySelector(".it");
      const n = unread.size;
      const mark = box.querySelector("em");
      if (n) mark.textContent = n;
      else mark.remove();
      box.setAttribute("aria-label", n ? `受信、新着${n}件` : "受信");
    }
    let timer = 0;
    function open(b, ms) {
      const put = () => {
        $("list9").innerHTML =
          `<div class="dent groove list letters" role="radiogroup" aria-label="一覧">${boxes[b]
            .map(
              ([from, title]) =>
                `<button type="button" class="it" role="radio"><b>${from}</b><small>${title}</small></button>`,
            )
            .join("")}</div>`;
        P.groove($("list9").firstElementChild, {
          pick(k, t, d) {
            swap($("rd9"), read(boxes[b][k]), d, t);
            see(b, k);
          },
        });
        for (const el of $("list9").querySelectorAll("b, small")) P.slip(el);
        swap($("rd9"), read(boxes[b][0]));
        see(b, 0);
      };
      clearTimeout(timer);
      if (ms && !P.calm) timer = setTimeout(put, ms * 0.8);
      else put();
    }
    P.groove($("n9"), { pick: open });
    open(0);
    function fold(on) {
      side.classList.toggle("min", on);
      side.dataset.names = on ? "side" : "off"; // 名前が見えている間は、ツールチップを表示しない
      $("fold").setAttribute("aria-expanded", !on);
      $("fold").setAttribute("aria-label", on ? "サイドバーを開く" : "サイドバーをたたむ");
    }
    $("fold").addEventListener("click", () => fold(!side.classList.contains("min")));
    fold(innerWidth < 1024);
  }

  // ── 10 右端に配置する ──
  {
    // 架空の町の地図。乱数のシードを固定しているので、常に同じ町になる
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cuts = (from, to, step, more) => {
      const list = [from];
      while (list.at(-1) < to) list.push(list.at(-1) + step + random() * more);
      return list;
    };
    const [xs, ys] = [cuts(-420, 420, 46, 44), cuts(-560, 560, 40, 46)];
    let town = "";
    const f = Math.trunc;
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < ys.length - 1; j++) {
        const [x, y] = [xs[i] + 5, ys[j] + 5];
        const [w, h] = [xs[i + 1] - xs[i] - 10, ys[j + 1] - ys[j] - 10];
        if (random() < 0.1) {
          town += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="4" fill="#cde8ba"/>`;
          continue;
        }
        const wide = random() < 0.5;
        const a = (wide ? w : h) * (0.35 + random() * 0.3);
        town += wide
          ? `<path d="M${f(x)} ${f(y)}h${f(a - 3)}v${f(h)}h${f(3 - a)}zM${f(x + a)} ${f(y)}h${f(w - a)}v${f(h * 0.6)}h${f(a - w)}z"/>`
          : `<path d="M${f(x)} ${f(y)}h${f(w)}v${f(a - 3)}h${f(-w)}zM${f(x)} ${f(y + a)}h${f(w * 0.7)}v${f(h - a)}h${f(-w * 0.7)}z"/>`;
      }
    const RIVER = "M-440 -250C-240 -300-200 -120-90 -60S60 60 40 220 160 420 260 580";
    const RAIL = "M-440-90L-120-130 130-110 440-210";
    const BIKE = "M-70 210Q-150 90-130-10T-20-150 90-220 180-250";
    const map = $("map");
    map.innerHTML = `<g id="mg"><path d="M-440-580H440V580H-440z" fill="#fff"/><g fill="#e6e0da">${town}</g>
      <path d="M60-330h190v170H110q-50-10-50-60z" fill="#b9dfa3"/><path d="M90-300q60 60 140 50M120-180q0-80 60-130" stroke="#fff" stroke-width="5" fill="none"/>
      <path d="${RIVER}" stroke="#a4d0f2" stroke-width="42" fill="none"/><path d="M-440 90L440-40M-60-580L70 580" stroke="#ffdf95" stroke-width="13"/>
      <g data-layer="1"><path d="${RAIL}" stroke="#423e41" stroke-width="8" fill="none"/><path d="${RAIL}" stroke="#fff" stroke-width="4.5" stroke-dasharray="11 11" fill="none"/><g fill="#fff" stroke="#423e41" stroke-width="4"><circle cx="-120" cy="-130" r="8"/><circle cx="40" cy="-117" r="8"/></g></g>
      <g data-layer="2"><path d="${BIKE}" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/><path d="${BIKE}" stroke="${COLORS[6][1]}" stroke-width="7" fill="none" stroke-linecap="round"/></g>
      <g font-weight="700" font-size="13" text-anchor="middle" fill="#383436" stroke="#fff" stroke-width="3.5" paint-order="stroke"><text x="165" y="-238">みどり公園</text><text x="40" y="-94" data-layer="1">橋の駅</text><text x="-10" y="130">川の道</text><text x="-120" y="70">図書館</text></g>
      <g fill="${COLORS[0][1]}"><circle cx="-30" cy="20" r="22" opacity=".3"/><circle cx="-30" cy="20" r="9" stroke="#fff" stroke-width="3.5"/></g></g>`;
    const kind = (k) => {
      for (const el of map.querySelectorAll("[data-layer]"))
        el.style.display = +el.dataset.layer === k ? "" : "none";
    };
    kind(0);

    // 地図の中央と大きさ。動かすときは、from から to への進捗（0〜1）を 1 つの数値で管理する
    const zoomOf = (level) => 0.72 * 1.42 ** level;
    let level = 1;
    let view = [-6, 0, zoomOf(level)];
    let from = view;
    let to = view;
    const put = () => {
      const [x, y, s] = view;
      map.firstElementChild.setAttribute(
        "transform",
        `translate(${map.clientWidth / 2} ${map.clientHeight / 2}) scale(${s}) translate(${-x} ${-y})`,
      );
    };
    const glide = P.magnet((u) => {
      const mix = (i) => from[i] + (to[i] - from[i]) * u;
      if (u > 0) view = [mix(0), mix(1), from[2] * (to[2] / from[2]) ** u];
      put();
    });
    const go = (next, ms) => {
      from = view;
      to = next;
      glide.jump(0);
      glide.go(1, ms);
    };
    const ends = () => {
      P.lock($("zi"), level === 4 && "これより大きくできません");
      P.lock($("zo"), level === 0 && "これより小さくできません");
    };
    const slider = P.vfader($("zf"), {
      value: level / 4,
      stops: [0, 0.25, 0.5, 0.75, 1],
      step: 0.25,
      text: (v) => `${Math.round(v * 4) + 1} / 5`,
      input(v) {
        const next = Math.round(v * 4);
        if (next === level) return;
        level = next;
        go([view[0], view[1], zoomOf(level)], 192);
        ends();
      },
    });
    ends();
    const zoom = (next, center = view, ms = 192) => {
      level = clamp(next, 0, 4);
      slider.set(level / 4, ms);
      go([center[0], center[1], zoomOf(level)], ms);
      ends();
    };
    $("zi").addEventListener("click", () => zoom(level + 1));
    $("zo").addEventListener("click", () => zoom(level - 1));
    $("here").addEventListener("click", () => zoom(Math.max(level, 2), [-30, 20], 256));
    $("d10").innerHTML = grooveHtml(
      "n10",
      "地図の種類",
      [
        ["map", "地図"],
        ["train", "電車"],
        ["bike", "自転車"],
      ],
      { vertical: true, radio: true },
    );
    P.groove($("n10"), { pick: kind });

    let grab = null;
    map.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      glide.stop();
      map.setPointerCapture(e.pointerId);
      grab = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    map.addEventListener("pointermove", (e) => {
      if (grab?.id !== e.pointerId) return;
      const [x, y, s] = view;
      view = [
        clamp(x - (e.clientX - grab.x) / s, -250, 250),
        clamp(y - (e.clientY - grab.y) / s, -300, 300),
        s,
      ];
      grab.x = e.clientX;
      grab.y = e.clientY;
      put();
    });
    for (const type of ENDS) map.addEventListener(type, () => (grab = null));
    new ResizeObserver(put).observe(map);
    put();
  }

  // ── 11 親指の弧 ──
  {
    const arc = $("arc");
    const page = $("p11");
    const RADIUS = 146;
    const PER = (30 * RADIUS * Math.PI) / 180; // 隣までの長さ（px）
    const tabs = [
      ["sun", "いま"],
      ["clock", "時間"],
      ["week", "週"],
      ["pin", "場所"],
    ];
    const pages = [
      () =>
        `<h4>みなと町</h4><p class="large">12<small>度</small></p><small>晴れ。風は弱め</small><div class="big">${scene(0)}</div>`,
      () =>
        `<h4>時間ごと</h4>${bars(3, [40, 46, 58, 74, 88, 96, 90, 72, 60, 52], () => true, ["6時", "10時", "14時", "18時"])}<p class="song"><b>14時に14度</b><small>夕方から冷えます</small></p>`,
      () =>
        `<h4>この1週間</h4>${rows([
          [null, "あした　11度", "くもり"],
          [null, "金曜　8度", "雨"],
          [null, "土曜　9度", "晴れ"],
          [null, "日曜　6度", "雪"],
        ])}`,
      () =>
        `<h4>場所</h4>${rows([
          [0, "みなと町", "12度"],
          [1, "山のふもと", "4度"],
          [7, "北の村", "−3度"],
        ])}`,
    ];
    // 円弧のくぼみ。太さの違う線を重ねて、.dent と同じ縁の影にする
    const shade = [
      [64, 8.5],
      [62, 5.5],
      [60, 4],
      [57, 2.6],
      [54, 1.6],
      [51, 0.8],
      [48, 0],
    ]
      .map(
        ([w, a]) =>
          `<path d="M46 192A146 146 0 0 1 192 46" stroke-width="${w}" style="stroke:color-mix(in srgb,rgb(var(--shade)) calc(${a}%*var(--dark)),var(--well))"/>`,
      )
      .join("");
    arc.style.setProperty("--chip", COLORS[3][1]);
    arc.innerHTML = `<i class="float disc"></i><svg class="ring" viewBox="0 0 236 236" aria-hidden="true">${shade}</svg><i class="slug"><b></b></i>${tabs
      .map(
        ([name, text]) =>
          `<button type="button" class="it" aria-label="${text}">${icon(name)}</button>`,
      )
      .join("")}${key("hand", "swap", "左手用に切り替え", "round")}`;
    const items = [...arc.querySelectorAll(".it")];
    const chip = arc.querySelector(".slug");
    let left = false;
    let at = 0;
    const angle = (k) => (left ? 360 - k * 30 : 180 + k * 30);
    const m = P.magnet((x) => {
      chip.style.rotate = `${angle(x)}deg`;
      items.forEach((b, i) => b.style.setProperty("--near", clamp(1 - Math.abs(i - x), 0, 1)));
    });
    function put() {
      arc.classList.toggle("l", left);
      items.forEach((b, k) => {
        const a = (angle(k) * Math.PI) / 180;
        b.style.left = `${(left ? 44 : 192) + RADIUS * Math.cos(a)}px`;
        b.style.top = `${192 + RADIUS * Math.sin(a)}px`;
        if (k === at) b.setAttribute("aria-current", "page");
        else b.removeAttribute("aria-current");
      });
      $("hand").setAttribute("aria-label", left ? "右手用に切り替え" : "左手用に切り替え");
      m.draw();
    }
    function go(k) {
      if (k === at) return;
      const d = Math.sign(k - at);
      const ms = Math.abs(k - at) < 2 ? 192 : 256;
      at = k;
      put();
      if (!m.held) m.go(k, ms, () => P.clack());
      swap(page, pages[k](), d, ms);
    }
    P.pull(arc, m, {
      n: items.length,
      get: () => at,
      set: go,
      pitch: () => PER,
      // 円弧に沿った長さ。左手用は向きが逆になる
      coord(e) {
        const r = arc.getBoundingClientRect();
        let a =
          (Math.atan2(e.clientY - r.top - 192, e.clientX - r.left - (left ? 44 : 192)) * 180) /
          Math.PI;
        if (a < 90) a += 360;
        return ((left ? -a : a) / 30) * PER;
      },
      start(e) {
        const k = items.indexOf(e.target.closest(".it"));
        if (k === at) return true;
        if (k >= 0) m.lean(at + (Math.sign(k - at) * 8) / PER);
        return false;
      },
    });
    arc.addEventListener("click", (e) => {
      const k = items.indexOf(e.target.closest(".it"));
      if (k >= 0) go(k);
    });
    $("hand").addEventListener("click", () =>
      P.fly(
        arc,
        () => {
          left = !left;
          put();
        },
        256,
      ),
    );
    put();
    swap(page, pages[0]());
  }

  // ── 12 引き出す ──
  {
    const drawer = $("drawer");
    const page = $("p12");
    let size = 0;
    page.innerHTML =
      "<h4>灯台の番</h4><p>灯台の明かりは、日が沈む三十分前にともる。祖父はその時刻を、時計ではなく海の色で決めていた。</p><p>青が灰色に変わり、沖の船が影になるころ、祖父は湯のみを置いて立ち上がる。階段は百四段。わたしは数えながら、うしろをついて行った。</p><p>上に着くと、町の明かりが先に見えた。「あっちは、もう帰った人の分」と祖父は言う。「こっちは、これから帰る人の分だ」</p><p>大きなレンズがゆっくり回り始める。光は海をなでて、遠くの船の窓を一度だけ光らせた。</p>";
    drawer.insertAdjacentHTML(
      "beforeend",
      `${key("fu", "big", "文字を大きく")}${key("fd", "small", "文字を小さく")}<i class="gap"></i>${grooveHtml(
        "n12",
        "文章の向き",
        [
          ["yoko", "横書き"],
          ["tate", "縦書き"],
        ],
        { vertical: true, radio: true },
      )}<i class="gap"></i>${key("km", "keep", "しおり", "", `aria-pressed="false" style="--chip:${COLORS[0][1]}"`)}`,
    );
    const open = () => drawer.classList.contains("open");
    const WIDTH = 80;
    const m = P.magnet((x) => drawer.style.setProperty("--o", x.toFixed(4)));
    function put(on) {
      drawer.classList.toggle("open", on);
      if (!m.held) m.go(+on, 256, () => P.clack());
      $("tab12").setAttribute("aria-expanded", on);
      $("tab12").setAttribute("aria-label", on ? "ツールを閉じる" : "ツールを開く");
    }
    P.pull($("tab12"), m, {
      n: 2,
      get: () => +open(),
      set: (k) => put(!!k),
      pitch: () => WIDTH,
      coord: (e) => -e.clientX,
      start: () => m.lean(open() ? 1 - 8 / WIDTH : 8 / WIDTH),
    });
    $("tab12").addEventListener("click", () => put(!open()));
    const resize = (d) => {
      size = clamp(size + d, -1, 3);
      page.style.setProperty("--fs", size);
      P.lock($("fu"), size === 3 && "これより大きくできません");
      P.lock($("fd"), size === -1 && "これより小さくできません");
    };
    $("fu").addEventListener("click", () => resize(1));
    $("fd").addEventListener("click", () => resize(-1));
    P.groove($("n12"), {
      pick(k) {
        page.classList.toggle("tate", !!k);
        page.scrollTop = page.scrollLeft = 0;
      },
    });
    $("km").addEventListener("click", () => $("mk").classList.toggle("on", P.press($("km"))));
  }

  // ── 13 文字の書式ツールバー ──
  {
    const paper = $("paper");
    const bar = $("bar13");
    // data-k = 段落の種類（見出し・本文・注）、data-s = 文字の大きさ、data-bold など = 1 か 0
    paper.innerHTML =
      '<p data-k="0">土曜の朝市のお知らせ</p><p data-k="1">2026-12-26の土曜に、広場で朝市を開きます。野菜、焼きたてのパン、花の苗が並びます。</p><p data-k="1">08:00から11:00まで。買い物の袋をお持ちください。</p><p data-k="2">雨の日は、となりの体育館で開きます。</p>';
    const FACES = [
      ["bold", "太字"],
      ["ital", "斜体"],
      ["under", "下線"],
    ];
    const ALIGN = ["left", "center", "right"];
    bar.innerHTML = `${grooveHtml(
      "k13",
      "段落の種類",
      [
        ["hh", "見出し"],
        ["tt", "本文"],
        ["note", "注"],
      ],
      { radio: true },
    )}
      <div class="set13">${FACES.map(([name, text]) => key(`f-${name}`, name, text, "quiet", 'aria-pressed="false"')).join("")}</div>
      ${grooveHtml(
        "a13",
        "文字揃え",
        [
          ["al", "左"],
          ["ac", "中央"],
          ["ar", "右"],
        ],
        { radio: true },
      )}
      <div class="set13" role="group" aria-label="文字の大きさ">${key("smaller", "minus", "文字を小さく")}<b class="n" id="s13"></b>${key("larger", "plus", "文字を大きく")}</div>
      ${key("cp13", "copy", "コピー", "pill goal", `style="--chip:${COLORS[5][1]}"`)}`;
    $("cp13").addEventListener("click", async () => {
      const ok = await P.write(paper.innerText);
      P.done($("cp13"), ok ? "コピーしました" : "コピーできませんでした", { ok });
    });

    const SIZES = [26, 17, 15];
    let now = paper.children[1];
    let quiet = false; // 段落を選び直しただけのときは、段落を書き換えない
    const sizeOf = (p) => +p.dataset.s || SIZES[+p.dataset.k || 0];
    const has = (p, face) =>
      p.dataset[face] ? p.dataset[face] === "1" : face === "bold" && p.dataset.k === "0";
    const look = (p) =>
      Object.assign(p.style, {
        fontSize: `${sizeOf(p)}px`,
        fontWeight: p.dataset.bold ? (has(p, "bold") ? 900 : 500) : "",
        fontStyle: has(p, "ital") ? "italic" : "",
        textDecoration: has(p, "under") ? "underline" : "",
      });
    const kind = P.groove($("k13"), {
      at: 1,
      pick(k) {
        if (quiet) return;
        now.dataset.k = k;
        delete now.dataset.s;
        look(now);
        sync();
      },
    });
    const align = P.groove($("a13"), {
      pick(k) {
        if (!quiet) now.style.textAlign = ALIGN[k];
      },
    });
    function sync() {
      quiet = true;
      kind.select(+now.dataset.k || 0);
      align.select(Math.max(0, ALIGN.indexOf(now.style.textAlign)));
      quiet = false;
      for (const [face] of FACES) P.press($(`f-${face}`), has(now, face));
      const s = sizeOf(now);
      $("s13").textContent = s;
      P.lock($("smaller"), s <= 13 && "これより小さくできません");
      P.lock($("larger"), s >= 40 && "これより大きくできません");
    }
    for (const [face] of FACES)
      $(`f-${face}`).addEventListener("click", () => {
        now.dataset[face] = has(now, face) ? "0" : "1";
        look(now);
        sync();
      });
    for (const [id, d] of [
      ["smaller", -1],
      ["larger", 1],
    ])
      $(id).addEventListener("click", () => {
        const s = sizeOf(now);
        now.dataset.s = clamp(s + d * (s >= 20 ? 2 : 1), 13, 40);
        look(now);
        sync();
      });
    // ツールを押しても、文章の選択を解除しない
    bar.addEventListener("mousedown", (e) => e.preventDefault());
    [...paper.children].forEach(look);
    sync();
    document.addEventListener("selectionchange", () => {
      let node = getSelection().anchorNode;
      if (!node || !paper.contains(node)) return;
      while (node && node.parentNode !== paper) node = node.parentNode;
      if (node?.nodeType !== 1 || node === now) return;
      now = node;
      sync();
    });
  }
  ready = true;
}
