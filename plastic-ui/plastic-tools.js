/* Proto の、詳細な入力・表・編集ツール・グラフの部品。plastic-ops.js の後に読み込むと、PlasticUI に追加される */
(() => {
  "use strict";
  if (typeof document === "undefined") return;
  const UI = window.PlasticUI;
  const { magnet, tell, tick, clack, grab, lock, copy, memory, short, kit } = UI;
  const {
    CHECK,
    TURN,
    clamp,
    wrap,
    half,
    setNumber,
    glyph,
    make,
    text,
    word,
    repeat,
    wipe,
    isOff,
  } = kit;

  // ── 共通の関数 ──
  const pathOf = {
    minus: '<path d="M6 12h12"/>',
    plus: '<path d="M12 6v12M6 12h12"/>',
    find: '<path d="M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12M15 15l5 5"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4"/>',
    sorted: '<path d="M7 14l5-5 5 5"/>',
    below: '<path d="M6 9l6 6 6-6"/>',
    play: '<path d="M7 4.5l12.5 7.5L7 19.5z"/>',
    pause: '<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/>',
    more: '<path d="M5 12h.1M12 12h.1M19 12h.1" stroke-width="4"/>',
  };
  const two = (v) => String(v).padStart(2, "0");
  let ids = 0;
  // カタカナで入力しても見つかるように、ひらがなにそろえる
  const plain = (words) =>
    half(words)
      .toLowerCase()
      .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt() - 96));

  // 入力した式を計算する（+ − × ÷ とかっこだけ）。「1,200」「¥980」「320 px」も受け付ける。計算できなければ NaN
  function calc(words) {
    const parts =
      half(words)
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/^\s*¥|\s*(px|円|°|%)\s*$/gi, "")
        .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
        .match(/\d+\.?\d*|\.\d+|[-+*/()]|\S/g) ?? [];
    let i = 0;
    const next = (...signs) => signs.includes(parts[i]) && parts[i++];
    function one() {
      if (next("-")) return -one();
      if (next("+")) return one();
      if (!next("(")) return i < parts.length ? Number(parts[i++]) : NaN;
      const v = sum();
      return next(")") ? v : NaN;
    }
    function product() {
      let v = one();
      for (let sign; (sign = next("*", "/"));) v = sign === "*" ? v * one() : v / one();
      return v;
    }
    function sum() {
      let v = product();
      for (let sign; (sign = next("+", "-"));) v += sign === "+" ? product() : -product();
      return v;
    }
    const v = sum();
    return i === parts.length && Number.isFinite(v) ? v : NaN;
  }

  // ════ 詳細な入力 ════

  // ── 数値入力欄 ── <div class="dent field number"></div>。入力・横方向のドラッグ・＋と − のボタン・上下の矢印キーで変更できる
  // 「320*2」のような計算式も入力できる。loop なら上限と下限がつながる。caption なら、ラベルを欄の中に表示する
  function number(
    box,
    {
      label = "",
      unit = "",
      min = 0,
      max = 9999,
      step = 1,
      value = min,
      loop,
      caption,
      input: tellChange,
    } = {},
  ) {
    const places = String(step).split(".")[1]?.length ?? 0;
    const nudge = (name, paths) => {
      const button = make(
        `<button type="button" class="nudge" tabindex="-1">${glyph(paths)}</button>`,
      );
      button.setAttribute("aria-label", `${label}を${name}`);
      return button;
    };
    box.dataset.names = "off"; // − と ＋ は見てわかるので、ツールチップを表示しない
    const minus = nudge("減らす", pathOf.minus);
    const plus = nudge("増やす", pathOf.plus);
    const area = make(
      '<label><span><input class="n" type="text" autocomplete="off" role="spinbutton"><i></i></span></label>',
    );
    const [input, tail] = area.firstElementChild.children;
    input.inputMode = min < 0 ? "text" : "decimal"; // iPhone の数字キーボードには − がない
    input.setAttribute("aria-label", label);
    input.setAttribute("aria-valuemin", min);
    input.setAttribute("aria-valuemax", max);
    tail.textContent = unit;
    tail.classList.toggle("joined", unit === "°"); // 「°」だけは、数との間に空白を入れない
    if (caption) area.dataset.label = label;
    box.append(minus, area, plus);
    const longest = Math.max(String(min).length, String(max).length);
    box.style.setProperty("--w", `${longest + (places && places + 1) + 0.4}ch`);

    const span = max - min + step;
    const fix = (v) => {
      const near = Math.round(v / step) * step;
      const real = loop ? wrap(near - min, span) + min : clamp(near, min, max);
      return +real.toFixed(places);
    };
    value = fix(value);
    const show = () => {
      input.value = value.toFixed(places);
      input.setAttribute("aria-valuenow", value);
      input.setAttribute("aria-valuetext", input.value + unit);
      if (loop) return;
      lock(minus, value <= min && `${min}より小さくできません`);
      lock(plus, value >= max && `${max}より大きくできません`);
    };
    function set(v, quiet) {
      const next = fix(v);
      const changed = next !== value;
      value = next;
      show();
      if (changed && !quiet) tellChange?.(value);
      return changed;
    }
    const read = () => {
      const words = input.value.trim();
      return calc(unit && words.endsWith(unit) ? words.slice(0, -unit.length) : words);
    };
    function take() {
      const v = read();
      if (Number.isNaN(v)) return show();
      if (set(v)) clack(0.6);
    }
    show();
    let before = value;
    input.addEventListener("focus", () => {
      before = value;
      input.select();
    });
    input.addEventListener("blur", take);
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (d) {
        const v = read();
        if (set((Number.isNaN(v) ? value : v) + d * step * (e.shiftKey ? 10 : 1))) tick();
        input.select();
      } else if (e.key === "Enter") {
        take();
        before = value;
        input.select();
      } else if (e.key === "Escape") {
        set(before);
        input.blur();
      } else return;
      e.preventDefault();
    });
    repeat(minus, () => set(value - step) && tick());
    repeat(plus, () => set(value + step) && tick());
    area.addEventListener("mousedown", (e) => {
      if (document.activeElement !== input) e.preventDefault();
    });
    grab(area, {
      axis: "x",
      down: () =>
        isOff(input) || document.activeElement === input ? false : { from: value, v: value, dx: 0 },
      move({ dx, sx, data }) {
        const speed = Math.abs(sx.get()); // ゆっくりドラッグすると細かく、速くドラッグすると大きく変わる
        data.v += (dx - data.dx) * step * (speed > 1 ? 2 : speed > 0.4 ? 1 : 0.5);
        data.dx = dx;
        if (!loop) data.v = clamp(data.v, min, max);
        if (set(data.v)) tick();
      },
      up(g, e, cancelled) {
        if (cancelled) set(g.data.from);
        else if (g.moved) clack(0.5);
        else input.focus();
      },
    });
    return {
      get value() {
        return value;
      },
      set,
      // 無効にするときは、false と理由（押すとお知らせに表示する）を渡す
      enable(on, why = true) {
        box.classList.toggle("flat", !on);
        input.readOnly = !on;
        for (const el of [input, minus, plus]) lock(el, !on && why);
        if (on) show();
        else input.value = "";
      },
    };
  }

  // ── 検索できる選択肢 ── <div class="combo"></div>。押すと、ボタンがそのまま検索欄になり、下（空きが狭いときは上）へ一覧が広がる
  // groups は [["見出し", ["名前", ["漢字の名前", "読み"], …]], …]
  function combo(host, { groups, value = 0, label = "", pick }) {
    const all = groups.flatMap(([, items]) => items.map((item) => [item].flat()));
    const names = all.map(([name]) => name);
    const keys = all.map((words) => plain(words.join(" ")));
    const id = `plastic-combo-${++ids}`;
    const button = make(
      `<button type="button" class="dent key" aria-haspopup="listbox" aria-expanded="false"><span class="lb"></span>${glyph(TURN)}</button>`,
    );
    button.firstElementChild.textContent = names[value];
    const box = make(
      `<div class="combo-box"><div class="combo-ask">${glyph(pathOf.find)}<input type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></div><div class="combo-list" role="listbox" id="${id}"><i class="tile"></i></div></div>`,
    );
    const input = box.querySelector("input");
    const { clear, sync: mark } = wipe(input);
    input.after(clear);
    const list = box.lastElementChild;
    const chip = list.firstElementChild;
    input.setAttribute("aria-label", `${label}を検索`);
    list.setAttribute("aria-label", label);
    const rows = [];
    const parts = groups.map(([title, items], j) => {
      const part = make(`<div role="group" aria-labelledby="${id}-g${j}"></div>`);
      const head = text("h4", title);
      head.id = `${id}-g${j}`;
      head.setAttribute("role", "presentation");
      part.append(head);
      for (const item of items) {
        const row = make(`<div role="option" id="${id}-${rows.length}"></div>`);
        row.setAttribute("aria-selected", rows.length === value);
        row.append(text("span", [item].flat()[0]));
        row.insertAdjacentHTML("beforeend", glyph(CHECK));
        rows.push(row);
        part.append(row);
      }
      return part;
    });
    const none = text("p", "見つかりませんでした");
    none.hidden = true;
    list.append(...parts, none);
    host.append(button, box);

    let open = false;
    let at = -1;
    let scrolled = 0;
    let byTouch = false;
    const place = magnet(setNumber(chip, "--y"));
    const m = magnet((x) => {
      box.style.setProperty("--m", x.toFixed(4));
      if (!open && x <= 0.001) box.classList.remove("on");
    });
    m.draw();
    const say = () => button.setAttribute("aria-label", `${label}：${names[value]}`);
    say();
    const headHeight = () => parts[0].firstElementChild.offsetHeight;
    // 見える位置までスクロールする。見出しの下に隠れないようにする
    function see(k) {
      const row = rows[k];
      const top = row.offsetTop - headHeight();
      const bottom = row.offsetTop + row.offsetHeight - list.clientHeight + 3;
      if (list.scrollTop > top) list.scrollTop = top;
      else if (list.scrollTop < bottom) list.scrollTop = bottom;
    }
    function aim(k, ms = 128, scroll = true) {
      const was = at;
      rows[was]?.classList.remove("at");
      at = k;
      chip.style.opacity = +(k >= 0);
      if (k < 0) {
        input.removeAttribute("aria-activedescendant");
        return;
      }
      rows[k].classList.add("at");
      input.setAttribute("aria-activedescendant", rows[k].id);
      if (scroll) see(k);
      if (ms && was >= 0) place.go(rows[k].offsetTop, ms);
      else place.jump(rows[k].offsetTop);
      if (ms && was !== k) tick();
    }
    const shown = () => rows.map((_, i) => i).filter((i) => !rows[i].hidden);
    function sift() {
      const q = plain(input.value.trim());
      mark();
      rows.forEach((row, i) => (row.hidden = !!q && !keys[i].includes(q)));
      for (const part of parts) part.hidden = !part.querySelector("[role=option]:not([hidden])");
      const left = shown();
      none.hidden = left.length > 0;
      list.scrollTop = 0;
      rows[at]?.classList.remove("at");
      at = -1;
      aim(q ? (left[0] ?? -1) : value, 0);
    }
    function show(touch) {
      if (open) return;
      open = true;
      scrolled = scrollY;
      const r = host.getBoundingClientRect();
      const below = innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const up = below < 312 && above > below;
      box.classList.toggle("up", up);
      box.style.setProperty("--height", `${clamp(up ? above : below, 144, 312)}px`);
      input.value = "";
      box.classList.add("on");
      sift();
      // 現在の行が中央に来るようにする。一番上の行が見出しの下で途切れない位置で止める
      const from = rows[value].offsetTop - list.clientHeight / 2 + 24;
      const top = rows.filter((row) => row.offsetTop - headHeight() <= from).at(-1);
      list.scrollTop = Math.max(0, (top?.offsetTop ?? 0) - headHeight());
      see(value);
      m.go(1, 224);
      button.setAttribute("aria-expanded", "true");
      input.setAttribute("aria-expanded", "true");
      if (!touch) input.focus({ preventScroll: true }); // タッチ操作のときは、キーボードを出さずに一覧だけを開く
    }
    function set(k) {
      rows[value].setAttribute("aria-selected", "false");
      value = k;
      rows[k].setAttribute("aria-selected", "true");
      word(button, names[k]);
      say();
    }
    function close(k = -1, back) {
      if (!open) return;
      open = false;
      button.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-expanded", "false");
      if (k >= 0) {
        set(k);
        clack();
        pick?.(k);
      }
      m.go(0, 160);
      if (back) button.focus({ preventScroll: true });
    }
    button.addEventListener("pointerup", (e) => (byTouch = e.pointerType === "touch"));
    button.addEventListener("click", (e) => show(e.detail && byTouch));
    button.addEventListener("keydown", (e) => {
      if (!/^Arrow(Up|Down)$/.test(e.key)) return;
      e.preventDefault();
      show();
    });
    input.addEventListener("input", sift);
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      const left = shown();
      const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key];
      if (d && left.length) {
        const k = left.indexOf(at) + d;
        const n = left.length;
        aim(left[Math.abs(d) > 1 ? clamp(k, 0, n - 1) : wrap(k, n)]);
      } else if (e.key === "Enter") {
        if (at >= 0) close(at, true);
      } else if (e.key === "Escape") {
        if (input.value) {
          input.value = "";
          sift();
        } else close(-1, true);
      } else if (!d) {
        if (e.key === "Tab") close(-1, true);
        return;
      }
      e.preventDefault();
    });
    box.addEventListener("mousedown", (e) => e.target !== input && e.preventDefault());
    const rowOf = (e) => rows.indexOf(e.target.closest("[role=option]"));
    list.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !open || !(e.movementX || e.movementY)) return;
      const k = rowOf(e);
      if (k >= 0 && k !== at) aim(k, 96, false);
    });
    list.addEventListener("click", (e) => {
      const k = rowOf(e);
      if (k < 0) return;
      const far = k !== at;
      if (far) aim(k, 96, false);
      setTimeout(() => close(k, !byTouch), far && !UI.calm ? 96 : 0); // チップの移動が終わってから閉じる
    });
    document.addEventListener("pointerdown", (e) => !host.contains(e.target) && close(), true);
    box.addEventListener("focusout", (e) => {
      if (e.relatedTarget && !host.contains(e.relatedTarget)) close();
    });
    // タッチ操作で開いた後に、ページをスクロールしたり画面の向きを変えたりしたとき
    const loose = () => document.activeElement !== input;
    addEventListener("resize", () => loose() && close());
    addEventListener(
      "scroll",
      () => open && loose() && Math.abs(scrollY - scrolled) > 48 && close(),
      { passive: true },
    );
    return {
      get value() {
        return value;
      },
      set,
    };
  }

  // 色相（0〜360）・鮮やかさ・明るさ（0〜1）と、#49e0b2 の形式を相互に変換する
  function toHex(h, s, v) {
    const part = (n) => {
      const k = (n + h / 60) % 6;
      const x = v - v * s * clamp(Math.min(k, 4 - k), 0, 1);
      return Math.round(255 * x)
        .toString(16)
        .padStart(2, "0");
    };
    return `#${part(5)}${part(3)}${part(1)}`;
  }
  function fromHex(hex, h = 0) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const top = Math.max(r, g, b);
    const d = top - Math.min(r, g, b);
    // 灰色には色相がないので、現在の色相を保つ
    if (d) h = (top === r ? (g - b) / d : top === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60;
    return [(h + 360) % 360, top && d / top, top];
  }

  // ── カラーピッカー ── <div class="color"></div>。横軸は鮮やかさ、縦軸は明るさ、下の帯は色相
  // 左下の四角は、左半分が前の色（old）で、押すとその色に戻る。右の欄には #1A2B3C のように入力する（# は省略できる）
  // 下に並ぶカラーサンプル（swatches）は、../color/color.js で計算した分類の色。input(色) は変わるたびに呼ぶ
  const SWATCHES = "#49e0b2 #02dafa #9ec5ff #d2b1ff #ffa0d0 #ffaa96 #f4b647 #b0d264".split(" ");
  function color(
    box,
    { value = "#49e0b2", old = value, swatches = SWATCHES, input: tellChange } = {},
  ) {
    const slider = (max, name) =>
      `<input class="vh" type="range" min="0" max="${max}" aria-label="${name}">`;
    box.insertAdjacentHTML(
      "beforeend",
      `<div class="dent color-map"><i class="tile"></i>${slider(100, "鮮やかさ")}${slider(100, "明るさ")}</div>
      <div class="dent color-hue"><i class="tile"></i>${slider(360, "色相")}</div>
      <div class="color-foot"><button type="button" class="dent key color-old" aria-label="前の色に戻す"></button>
      <div class="dent field"><input type="text" class="n" aria-label="カラーコード" placeholder="#1A2B3C" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9"></div></div>
      <div class="color-picks" role="group" aria-label="カラーサンプル"></div>`,
    );
    const picks = swatches.map((hex) => {
      const button = make('<button type="button"></button>');
      button.setAttribute("aria-label", hex.toUpperCase());
      button.style.setProperty("--c", hex);
      button.addEventListener("click", () => {
        load(hex, 192);
        clack(0.6);
      });
      return button;
    });
    box.lastElementChild.append(...picks);
    const map = box.querySelector(".color-map");
    const band = box.querySelector(".color-hue");
    const [S, V, H, code] = box.querySelectorAll("input");
    let [h, s, v] = fromHex(value);
    const X = magnet(setNumber(map, "--x"));
    const Y = magnet(setNumber(map, "--y"));
    const Z = magnet((x) => {
      band.style.setProperty("--x", x.toFixed(4));
      box.style.setProperty("--h", (x * 360).toFixed(1));
    });
    const mark = () => {
      S.value = Math.round(s * 100);
      V.value = Math.round(v * 100);
      H.value = Math.round(h);
      S.setAttribute("aria-valuetext", `${S.value} %`);
      V.setAttribute("aria-valuetext", `${V.value} %`);
      H.setAttribute("aria-valuetext", `${H.value}°`);
      picks.forEach((el, i) => el.setAttribute("aria-pressed", swatches[i] === value));
      box.style.setProperty("--now", value);
      if (document.activeElement !== code) code.value = value.toUpperCase();
    };
    // ms がなければ、指に追従する
    function put(nh, ns, nv, ms, quiet) {
      [h, s, v] = [nh, ns, nv];
      for (const [m, x] of [
        [X, s],
        [Y, 1 - v],
        [Z, h / 360],
      ])
        if (ms) m.go(x, ms);
        else m.aim(x);
      const next = toHex(h, s, v);
      const changed = next !== value;
      value = next;
      mark();
      if (changed && !quiet) tellChange?.(value);
    }
    const load = (hex, ms, quiet) => put(...fromHex(hex, h), ms, quiet);
    box.style.setProperty("--old", old);
    X.jump(s);
    Y.jump(1 - v);
    Z.jump(h / 360);
    mark();
    S.addEventListener("input", () => put(h, S.value / 100, v, 96));
    V.addEventListener("input", () => put(h, s, V.value / 100, 96));
    H.addEventListener("input", () => put(+H.value, s, v, 96));
    const EDGE = 24; // チップの中央が動ける範囲は、両端から 24px 内側
    grab(map, {
      down(e) {
        const r = map.getBoundingClientRect();
        const [w, t] = [r.width - EDGE * 2, r.height - EDGE * 2];
        const x = (e.clientX - r.left - EDGE) / w;
        const y = (e.clientY - r.top - EDGE) / t;
        const hit = Math.abs(x - s) * w < EDGE && Math.abs(y - 1 + v) * t < EDGE;
        if (!hit) put(h, clamp(x), 1 - clamp(y), 160);
        return { x: hit ? s : x, y: hit ? 1 - v : y, w, t };
      },
      move: ({ dx, dy, data }) =>
        put(h, clamp(data.x + dx / data.w), 1 - clamp(data.y + dy / data.t)),
      up: (g) => g.moved || clack(0.5),
    });
    grab(band, {
      axis: "x",
      down(e) {
        const r = band.getBoundingClientRect();
        const w = r.width - EDGE * 2;
        const x = (e.clientX - r.left - EDGE) / w;
        const hit = Math.abs(x - h / 360) * w < EDGE;
        if (!hit && e.pointerType !== "touch") put(clamp(x) * 360, s, v, 160);
        return { from: h, x: hit ? h / 360 : x, w, hit };
      },
      move: ({ dx, data, first }) =>
        put(clamp(data.x + dx / data.w) * 360, s, v, first && !data.hit ? 96 : 0),
      up({ moved, data }, e, cancelled) {
        if (cancelled) return put(data.from, s, v, 128);
        if (moved) return;
        if (!data.hit) put(clamp(data.x) * 360, s, v, 160);
        clack(0.5);
      },
    });
    // 「#4eb」「49E0B2」も受け付ける
    const read = () => {
      const t = half(code.value).trim().replace(/^#/, "").toLowerCase();
      const full = /^[\da-f]{3}$/.test(t) ? [...t].map((c) => c + c).join("") : t;
      return /^[\da-f]{6}$/.test(full) ? `#${full}` : "";
    };
    code.addEventListener("input", () => read() && load(read(), 192));
    code.addEventListener("focus", () => code.select());
    code.addEventListener("blur", () => (code.value = value.toUpperCase()));
    code.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      code.blur();
      clack();
    });
    box.querySelector(".color-old").addEventListener("click", () => load(old, 256));
    return {
      get value() {
        return value;
      },
      set: (hex) => load(hex, 192, true),
    };
  }

  // ── 日時 ── <div class="dent field datetime" role="group" aria-label="公開"></div>
  // 数字を続けて入力すると、白いチップが次の位置へ移動する。右のボタンからは、カレンダーと回転式の数字で選択できる
  function datetime(field, { value = new Date(), input: tellChange } = {}) {
    const PARTS = [
      ["年", 4, "-"],
      ["月", 2, "-"],
      ["日", 2, ""],
      ["時", 2, ":"],
      ["分", 2, ""],
    ];
    const low = [1900, 1, 1, 0, 0];
    const top = (i) =>
      [9999, 12, new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate(), 23, 59][i];
    const split = (d) => [
      d.getFullYear(),
      d.getMonth() + 1,
      d.getDate(),
      d.getHours(),
      d.getMinutes(),
    ];
    const line = make('<div><i class="tile"></i></div>');
    const inputs = PARTS.map(([name, size, after], i) => {
      line.insertAdjacentHTML(
        "beforeend",
        `<input type="text" class="n" inputmode="numeric" maxlength="${size}" autocomplete="off" aria-label="${name}" style="--size:${size}">${i < 4 ? `<span aria-hidden="true">${after}</span>` : ""}`,
      );
      return line.querySelectorAll("input")[i];
    });
    const button = make(
      `<button type="button" class="nudge" aria-label="カレンダー">${glyph(pathOf.calendar)}</button>`,
    );
    field.append(line, button);
    const chip = line.firstElementChild;
    const X = magnet(setNumber(chip, "--x"));
    const W = magnet(setNumber(chip, "--w"));
    let on = -1; // 現在の入力位置
    const show = (skip = -1) =>
      split(value).forEach((v, i) => {
        if (i !== skip) inputs[i].value = String(v).padStart(PARTS[i][1], "0");
      });
    function set(date, quiet) {
      const changed = +date !== +value;
      value = date;
      if (changed && !quiet) tellChange?.(value);
    }
    // i 番目だけを変える。年や月を変えて存在しない日になったら、その月の末日にする
    function put(i, v) {
      const p = split(value);
      p[i] = clamp(v, low[i], top(i));
      p[2] = Math.min(p[2], new Date(p[0], p[1], 0).getDate());
      set(new Date(p[0], p[1] - 1, p[2], p[3], p[4]));
    }
    const digits = (el) => half(el.value).replace(/\D/g, "");
    function take(i) {
      const words = digits(inputs[i]);
      if (words) put(i, +words + (i === 0 && words.length < 3 ? 2000 : 0));
      show();
    }
    show();
    inputs.forEach((el, i) => {
      el.addEventListener("focus", () => {
        const first = on < 0;
        on = i;
        X[first ? "jump" : "go"](el.offsetLeft, 128);
        W[first ? "jump" : "go"](el.offsetWidth, 128);
        el.select();
      });
      el.addEventListener("mouseup", (e) => {
        e.preventDefault();
        el.select();
      });
      el.addEventListener("blur", () => {
        take(i);
        setTimeout(() => !line.contains(document.activeElement) && (on = -1), 0);
      });
      el.addEventListener("input", () => {
        const words = digits(el);
        if (words !== el.value) el.value = words;
        if (!words) return;
        tick();
        // 桁がそろうか、もう 1 桁入力すると上限を超えるときは、次へ進む
        if (words.length < PARTS[i][1] && !(i && +words * 10 > top(i))) return;
        take(i);
        clack(0.6);
        if (i < 4) inputs[i + 1].focus();
        else el.select();
      });
      el.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (d) {
          take(i);
          const v = split(value)[i] + d;
          put(i, v > top(i) ? low[i] : v < low[i] ? top(i) : v);
          show();
          el.select();
          tick();
        } else if (e.key === "ArrowRight" || /^[/:. ]$/.test(e.key)) inputs[i + 1]?.focus();
        else if (e.key === "ArrowLeft" || (e.key === "Backspace" && !el.value))
          inputs[i - 1]?.focus();
        else if (e.key === "Enter") {
          take(i);
          el.select();
          clack(0.6);
        } else return;
        e.preventDefault();
      });
    });
    // 数字の間を押したら、近いほうを選択する
    line.addEventListener("pointerdown", (e) => {
      if (e.target.localName === "input") return;
      e.preventDefault();
      const far = (el) => {
        const r = el.getBoundingClientRect();
        return Math.abs(r.left + r.width / 2 - e.clientX);
      };
      inputs.reduce((a, b) => (far(b) < far(a) ? b : a)).focus();
    });

    const box = make(
      `<dialog class="board dialog datetime-box" aria-label="日時"><div class="datetime-two"><div class="calendar"></div>
      <div class="dent roll" role="group" aria-label="時刻"><i class="lens tile"></i><div class="wheel" role="spinbutton" tabindex="0" aria-label="時"></div><span class="colon" aria-hidden="true">:</span><div class="wheel" role="spinbutton" tabindex="0" aria-label="分"></div></div></div>
      <div class="datetime-keys"><button type="button" class="dent key pill"><span class="lb">現在</span></button><button type="button" class="dent key pill goal"><span class="lb">決定</span></button></div></dialog>`,
    );
    field.after(box);
    const [now, ok] = box.querySelectorAll(".datetime-keys button");
    const days = UI.calendar(box.querySelector(".calendar"), { value });
    const wheels = [...box.querySelectorAll(".wheel")].map((el, i) => {
      const wheel = UI.wheel(el, { max: i ? 59 : 23, value: split(value)[3 + i] });
      el.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          wheel.set(wrap(wheel.value + Math.sign(e.deltaY), i ? 60 : 24));
        },
        { passive: false },
      );
      return wheel;
    });
    const load = (date, jump) => {
      days.set(date);
      wheels[0].set(date.getHours(), jump);
      wheels[1].set(date.getMinutes(), jump);
    };
    button.addEventListener("click", () => load(value, true));
    const popup = UI.dialog(box, { from: button });
    now.addEventListener("click", () => load(new Date()));
    ok.addEventListener("click", () => {
      const d = days.value;
      const [hour, minute] = wheels.map((w) => w.value);
      set(new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute));
      show();
      popup.close();
      tell("日時を設定しました");
    });
    return {
      get value() {
        return value;
      },
      set(date) {
        set(date, true);
        show();
      },
    };
  }

  // ════ 表と文章 ════

  // ── 表 ── <div class="dent table"></div>。1 本のくぼみに行が並び、選択した行に白いチップを 1 枚表示する
  // 見出しを押すと並べ替える。選択した行の編集できるセルをもう一度押すと、その場で編集できる
  // columns は { key, label, width（最小の幅）, edit: true, min, max, minor: true（幅が狭いと隠す）, value: (row) => 計算した値, show: (値) => 表示する文字列 }
  // 1 列目は名前（文字。左揃え）、ほかは数（右揃え）。change(row, key) は編集するたびに呼ぶ
  // 長い名前は、セルの中を横にスクロールして読む（続きがある側の端をぼかす）。remember に名前を渡すと、並び順を保存し、次に開いたときも使う
  function table(box, { label = "", columns, rows, change, remember }) {
    rows = rows.map((row) => ({ ...row }));
    const valueOf = (row, c) => (c.value ? c.value(row) : row[c.key]);
    const wordsOf = (row, c) =>
      c.show ? c.show(valueOf(row, c)) : valueOf(row, c).toLocaleString("ja-JP");
    const last = columns.length - 1;
    box.setAttribute("role", "grid");
    box.setAttribute("aria-label", label);
    const top = make('<div role="row" class="table-head"></div>');
    const heads = columns.map((c, j) => {
      const head = make('<div role="columnheader"><button type="button"></button></div>');
      head.classList.toggle("end", j > 0);
      head.classList.toggle("minor", !!c.minor);
      head.firstElementChild.append(text("span", c.label));
      head.firstElementChild.insertAdjacentHTML("beforeend", glyph(pathOf.sorted));
      top.append(head);
      return head;
    });
    const body = make('<div role="rowgroup" class="table-body"><i class="tile"></i></div>');
    body.style.setProperty("--n", rows.length);
    const lines = rows.map(() => make('<div role="row"></div>'));
    const cells = lines.map((line) =>
      columns.map((c, j) => {
        const cell = make('<div role="gridcell" tabindex="-1"><span></span></div>');
        cell.classList.toggle("end", j > 0);
        cell.classList.toggle("n", j > 0);
        cell.classList.toggle("minor", !!c.minor);
        UI.slip(cell.firstElementChild);
        if (c.edit) cell.classList.add("editable");
        else cell.setAttribute("aria-readonly", "true");
        line.append(cell);
        return cell;
      }),
    );
    body.prepend(...lines);
    box.append(top, body);
    const chipEl = body.querySelector(".tile");

    // 行ごとの位置を 1 つの数値で管理する。行がすれ違う間は、速い行ほど文字を薄くする（重なっても読める）
    const places = lines.map((line, i) =>
      magnet((x, v) => {
        line.style.setProperty("--i", x.toFixed(4));
        line.style.setProperty("--o", (1 - Math.min(0.8, Math.abs(v) * 48)).toFixed(2));
      }, i),
    );
    const chip = magnet(setNumber(body, "--c"));
    const arrows = heads.map((head) => magnet(setNumber(head, "--d")));
    for (const m of [...places, chip]) m.draw();
    let order = rows.map((_, i) => i); // 表示順に並べた、行の番号
    let by = -1; // 並べ替えに使っている列
    let way = 1; // 1 = 昇順、-1 = 降順
    let now = [0, 0]; // 選択した行と列
    let editing = null;
    let used = false;
    let passing = 0;

    function fill() {
      const widths = columns.map((c, j) => {
        let longest = 0;
        rows.forEach((row, i) => {
          const el = cells[i][j].firstElementChild;
          const words = wordsOf(row, c);
          if (el.textContent !== words) el.textContent = words;
          longest = Math.max(longest, words.length);
        });
        return j ? `max(${c.width ?? 72}px, calc(24px + ${longest + 0.5}ch))` : "minmax(0, 1fr)";
      });
      box.style.setProperty("--widths", widths.join(" "));
      box.style.setProperty("--narrow", widths.filter((_, j) => !columns[j].minor).join(" "));
    }
    fill();
    function at(i, j, focus = true) {
      const [oldI, oldJ] = now;
      cells[oldI][oldJ].tabIndex = -1;
      lines[oldI].classList.remove("sel");
      lines[oldI].removeAttribute("aria-selected");
      now = [i, j];
      cells[i][j].tabIndex = 0;
      lines[i].classList.add("sel");
      lines[i].setAttribute("aria-selected", "true");
      const k = order.indexOf(i);
      if (chip.to !== k) chip.go(k, Math.min(256, 128 + Math.abs(k - chip.x) * 48), () => clack());
      if (focus) cells[i][j].focus();
    }
    if (rows.length) at(0, 0, false);

    // 行がそれぞれの位置まで動く。白いチップは、選択した行と同じ速さで動く
    function place() {
      body.classList.add("passing"); // ほかの行は、白いチップの下を通る
      clearTimeout(passing);
      passing = setTimeout(() => body.classList.remove("passing"), 320);
      const time = (m, k) => (Math.abs(k - m.x) > 2 ? 288 : 224);
      order.forEach((i, k) => places[i].to !== k && places[i].go(k, time(places[i], k)));
      const k = order.indexOf(now[0]);
      if (chip.to !== k) chip.go(k, time(places[now[0]], k), () => clack());
      // 読み上げの順序も、表示順にそろえる
      const focused = body.contains(document.activeElement) ? document.activeElement : null;
      body.append(...order.map((i) => lines[i]), chipEl);
      focused?.focus({ preventScroll: true });
    }
    function sort() {
      if (by < 0 || editing) return;
      const c = columns[by];
      order = [...order].sort((a, b) => {
        const [x, y] = [valueOf(rows[a], c), valueOf(rows[b], c)];
        return way * (by ? x - y : String(x).localeCompare(String(y), "ja"));
      });
      place();
    }
    function line(j, to) {
      if (by !== j) {
        heads[by]?.removeAttribute("aria-sort");
        arrows[j].jump(to > 0 ? 0 : 1);
      }
      by = j;
      way = to;
      arrows[j].go(way > 0 ? 0 : 1, 192);
      heads[j].setAttribute("aria-sort", way > 0 ? "ascending" : "descending");
      sort();
    }
    const saved = remember && memory.get(`${remember}.sort`);
    if (saved && columns[saved[0]]) {
      line(...saved);
      for (const m of [...places, chip]) m.jump(m.to);
    }
    heads.forEach((head, j) =>
      head.firstElementChild.addEventListener("click", () => {
        line(j, by === j ? -way : j ? -1 : 1); // 数は、降順を先にする
        if (remember) memory.set(`${remember}.sort`, [by, way]);
        const names = j ? ["小さい順", "大きい順"] : ["五十音順", "逆順"];
        tell(`${columns[j].label}の${names[way > 0 ? 0 : 1]}`);
      }),
    );

    function edit(i, j, first) {
      const c = columns[j];
      if (!c.edit || editing) return;
      const cell = cells[i][j];
      const input = make('<input type="text" autocomplete="off">');
      input.setAttribute("aria-label", c.label);
      if (j) {
        input.className = "n";
        input.inputMode = c.min < 0 ? "text" : "decimal";
      }
      input.value = first ?? rows[i][c.key];
      cell.append(input);
      cell.firstElementChild.style.visibility = "hidden";
      input.focus({ preventScroll: true });
      if (first === undefined) input.select();
      function end(keep, next) {
        if (editing?.input !== input) return;
        editing = null;
        const before = rows[i][c.key];
        if (keep && j) {
          const v = calc(input.value);
          if (!Number.isNaN(v)) rows[i][c.key] = clamp(Math.round(v), c.min ?? 0, c.max ?? 99999);
        } else if (keep) rows[i][c.key] = input.value.trim() || before;
        cell.firstElementChild.style.visibility = "";
        input.remove();
        const changed = rows[i][c.key] !== before;
        if (changed) {
          fill();
          cells.flat().forEach((cell) => cell.firstElementChild.ends());
          clack(0.5);
          change?.(rows[i], c.key);
        }
        if (next === "down") at(order[Math.min(order.indexOf(i) + 1, rows.length - 1)], j);
        else if (next === "right") at(i, j + 1);
        else if (next) at(i, j);
        // 並べ替えに使っている列か、計算した列に影響するときだけ、並べ替える
        if (changed && by >= 0 && (by === j || columns[by].value)) setTimeout(sort, 96);
      }
      editing = { input, end };
      input.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        e.stopPropagation();
        if (e.key === "Enter") end(true, "down");
        else if (e.key === "Escape") end(false, "stay");
        else if (e.key === "Tab" && !e.shiftKey && columns[j + 1]?.edit) {
          end(true, "right");
          edit(i, j + 1);
        } else return;
        e.preventDefault();
      });
      input.addEventListener("blur", () => end(true));
    }
    const cellOf = (e) => e.target !== editing?.input && e.target.closest("[role=gridcell]");
    body.addEventListener("mousedown", (e) => cellOf(e) && e.preventDefault());
    body.addEventListener("click", (e) => {
      const cell = cellOf(e);
      if (!cell) return;
      const i = cells.findIndex((line) => line.includes(cell));
      const j = cells[i].indexOf(cell);
      const again = used && now[0] === i;
      used = true;
      editing?.end(true);
      at(i, j);
      if (again) edit(i, j);
    });
    body.addEventListener("keydown", (e) => {
      if (editing) return;
      const [i, j] = now;
      const d = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
        Home: [0, -last],
        End: [0, last],
      }[e.key];
      if (d) {
        // セルの中に続きがあれば、先にその中をスクロールする
        const el = cells[i][j].firstElementChild;
        if (Math.abs(d[1]) === 1 && el.classList.contains(d[1] > 0 ? "after" : "before")) {
          el.scrollBy({ left: d[1] * 48 });
          e.preventDefault();
          return;
        }
        let to = clamp(j + d[1], 0, last);
        if (!cells[i][to].offsetWidth) to += d[1] > 0 ? 1 : -1; // 幅が狭くて隠れている列は飛ばす
        at(order[clamp(order.indexOf(i) + d[0], 0, rows.length - 1)], clamp(to, 0, last));
      } else if (e.key === "Enter" || e.key === "F2") edit(i, j);
      else if (j && columns[j].edit && /^[\d.+-]$/.test(e.key) && !e.ctrlKey && !e.metaKey)
        edit(i, j, e.key); // 数字の入力を始めたら、そのまま編集を始める
      else return;
      e.preventDefault();
    });
    return {
      get rows() {
        return order.map((i) => rows[i]);
      },
    };
  }

  // ── 折りたたみ（内容が長いもの）──
  // <div class="fold" id="about"><h4><button type="button" class="dent key"><span class="lb">見出し</span></button></h4><div><div>内容</div></div></div>
  // 初期状態は開いている（aria-expanded="false" と書くと閉じた状態になる）。id があると開閉の状態を保存し、次に開いたときも使う
  // 矢印は、開くと下、閉じると右を向く。閉じた内容も、ページ内検索で見つかると開く
  function fold(el) {
    const button = el.querySelector("button");
    const inner = el.children[1];
    const key = el.id && `fold.${el.id}`;
    let open = (key && memory.get(key)) ?? button.getAttribute("aria-expanded") !== "false";
    inner.id ||= `plastic-fold-${++ids}`;
    inner.setAttribute("role", "region");
    inner.setAttribute("aria-label", button.textContent.trim());
    button.setAttribute("aria-controls", inner.id);
    button.insertAdjacentHTML("beforeend", glyph(pathOf.below));
    const m = magnet((x) => {
      el.style.setProperty("--o", x.toFixed(4));
      el.classList.toggle("full", open && x === 1); // 開ききったら、高さの指定を外す
      if (!open && x === 0) inner.setAttribute("hidden", "until-found");
    }, +open);
    button.setAttribute("aria-expanded", open);
    m.draw();
    function set(v, jump) {
      open = v;
      if (key) memory.set(key, v);
      button.setAttribute("aria-expanded", v);
      if (v) inner.removeAttribute("hidden");
      const height = inner.firstElementChild.offsetHeight;
      el.style.setProperty("--height", height);
      if (jump) m.jump(+v);
      else m.go(+v, clamp(160 + height * 0.4, 192, 320), () => clack(v ? 1 : 0.6));
    }
    button.addEventListener("click", () => set(!open));
    inner.addEventListener("beforematch", () => set(true, true));
    return {
      get open() {
        return open;
      },
      set,
    };
  }

  // コードの語句を、種類ごとに色分けする（.k = キーワード、.s = 文字列、.d = 数、.c = コメント）
  // 色は ../color/color.js のコードの色。静的なコードには UI.paint(要素) で付ける
  const WORDS =
    "const|let|var|function|return|if|else|for|while|of|in|new|class|async|await|import|export|from|default|true|false|null|undefined|try|catch";
  const TOKENS = new RegExp(
    [
      "(\\/\\*[\\s\\S]*?\\*\\/|(?<![:\\w])\\/\\/.*|<!--[\\s\\S]*?-->)",
      "(\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'|`(?:[^`\\\\]|\\\\.)*`)",
      `(@[\\w-]+|--[\\w-]+|(?<![\\w-])(?:${WORDS})(?![\\w-]))`,
      "(#[\\da-fA-F]{3,8}\\b|(?<![\\w-])-?\\d[\\d.]*(?:[a-z]+|%)?)",
    ].join("|"),
    "g",
  );
  function paint(el, words = el.textContent) {
    const parts = [];
    let from = 0;
    for (const m of words.matchAll(TOKENS)) {
      const kind = ["c", "s", "k", "d"][m.slice(1).findIndex((v) => v !== undefined)];
      parts.push(words.slice(from, m.index), text("span", m[0], kind));
      from = m.index + m[0].length;
    }
    el.replaceChildren(...parts, words.slice(from));
  }

  const copyKey = () =>
    make('<button type="button" class="dent key sq copy" aria-label="コピー"></button>');

  // ── コードブロック ── <div class="code"><pre><code>…</code></pre></div>。色分け・行番号・右上のコピーボタンが付く
  // 行番号は選択できず、コピーする文字列にも入らない。長い行は折り返さず、横にスクロールする
  function snippet(box) {
    const pre = box.querySelector("pre");
    const code = pre.querySelector("code");
    const words = code.textContent;
    const n = words.trimEnd().split("\n").length;
    paint(code);
    const numbers = text(
      "span",
      Array.from({ length: n }, (_, i) => i + 1).join("\n"),
      "code-nums",
    );
    numbers.setAttribute("aria-hidden", "true");
    pre.prepend(numbers);
    pre.tabIndex = 0;
    const button = copyKey();
    box.append(button);
    copy(button, {
      words: () => words,
      select: () => getSelection().selectAllChildren(code),
    });
  }

  // ── コードエディター ── <div class="dent field code-field"></div>。編集中の行へ、白いチップが移動する
  // 語句は種類ごとに色分けする。長い行は折り返さず、横にスクロールする。コピーするときに行番号は入らない
  // base（元のテキスト）を渡すと、変更した行の番号が濃くなる。change({ add, cut }) に、追加した行数と削除した行数を渡す
  function code(box, { value = "", base, label = "コード", change } = {}) {
    // 行番号・白いチップ・テキストを同じ要素に載せて、まとめてスクロールする（別々に動かすと、スクロール中に行がずれる）
    const roll = make(
      '<div class="code-roll"><div><i class="tile"></i><div class="code-lines" aria-hidden="true"></div><div class="code-clip" aria-hidden="true"><pre class="code-paint"></pre></div><textarea spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off"></textarea></div></div>',
    );
    const [chip, numbers, clip, input] = roll.firstElementChild.children;
    const colored = clip.firstElementChild;
    const button = copyKey();
    box.append(roll, button);
    input.setAttribute("aria-label", label);
    input.value = value;
    const Y = magnet(setNumber(chip, "--y"));
    Y.draw();
    const EDGE = 15; // 上と下の余白
    let line = -1; // 編集中の行
    let height = 26; // 1 行の高さ
    let ready = false;

    // 元のテキストと、行ごとに比較する
    function compare() {
      const now = input.value.split("\n");
      const changed = new Set();
      if (base === undefined) return { size: now.length, changed, cut: 0 };
      const old = base.split("\n");
      // 先頭と末尾の同じ行を除いてから、残りだけを比較する（長いテキストでも、入力のたびに重くならない）
      let top = 0;
      while (top < Math.min(old.length, now.length) && old[top] === now[top]) top++;
      let n = old.length;
      let m = now.length;
      while (n > top && m > top && old[n - 1] === now[m - 1]) {
        n--;
        m--;
      }
      const same = Array.from({ length: n - top + 1 }, () => new Uint32Array(m - top + 1));
      for (let i = n - top - 1; i >= 0; i--)
        for (let j = m - top - 1; j >= 0; j--)
          same[i][j] =
            old[top + i] === now[top + j]
              ? same[i + 1][j + 1] + 1
              : Math.max(same[i + 1][j], same[i][j + 1]);
      let cut = 0;
      for (let i = 0, j = 0; i < n - top || j < m - top;) {
        if (i < n - top && j < m - top && old[top + i] === now[top + j]) {
          i++;
          j++;
        } else if (j >= m - top || (i < n - top && same[i + 1][j] >= same[i][j + 1])) {
          i++;
          cut++;
        } else changed.add(top + j++);
      }
      return { size: now.length, changed, cut };
    }
    function read() {
      const { size, changed, cut } = compare();
      while (numbers.children.length < size)
        numbers.append(text("span", numbers.children.length + 1));
      while (numbers.children.length > size) numbers.lastChild.remove();
      [...numbers.children].forEach((el, i) => el.classList.toggle("changed", changed.has(i)));
      paint(colored, `${input.value}\n`);
      where();
      if (ready) see();
      change?.({ add: changed.size, cut });
    }
    function where() {
      const back = input.selectionDirection === "backward";
      const c = back ? input.selectionStart : input.selectionEnd;
      const k = input.value.slice(0, c).split("\n").length - 1;
      if (!c || input.value[c - 1] === "\n") input.scrollLeft = 0;
      if (k !== line) {
        if (ready) {
          Y.go(k, 128);
          tick();
        } else Y.jump(k);
        line = k;
        if (document.activeElement === input) see();
      }
      dodge();
    }
    // 編集中の行が枠内に見えるようにスクロールする
    function see() {
      input.scrollTop = 0;
      const top = line * height;
      const room = roll.clientHeight - EDGE * 2;
      if (top < roll.scrollTop) roll.scrollTop = top;
      else if (top + height > roll.scrollTop + room) roll.scrollTop = top + height - room;
    }
    // 編集中の長い行がボタンの下に入る間だけ、ボタンを隠す
    const pen = document.createElement("canvas").getContext("2d");
    function dodge() {
      let under = document.activeElement === input && line * height + EDGE - roll.scrollTop < 51;
      if (under) {
        pen.font = getComputedStyle(input).font;
        const words = input.value.split("\n")[line] ?? "";
        under = pen.measureText(words).width > input.clientWidth - 64;
      }
      box.classList.toggle("long", under);
    }
    // 1 行の高さは、行番号の要素を測って求める（OS の設定で文字を大きくすると、行も高くなる）
    new ResizeObserver(() => {
      const h = numbers.firstChild?.getBoundingClientRect().height;
      if (!h || h === height) return;
      height = h;
      box.style.setProperty("--line-height", `${h}px`);
    }).observe(numbers);
    roll.addEventListener("scroll", dodge, { passive: true });
    input.addEventListener(
      "scroll",
      () => (colored.style.transform = `translateX(${-input.scrollLeft}px)`),
      { passive: true },
    );
    for (const type of ["focus", "blur"]) input.addEventListener(type, dodge);
    for (const type of ["keyup", "click"]) input.addEventListener(type, where);
    document.addEventListener("selectionchange", () => document.activeElement === input && where());
    input.addEventListener("input", read);
    // かっこの後で改行したら、インデントを続ける
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing || e.metaKey || e.ctrlKey) return;
      const start = input.selectionStart;
      const before = input.value.slice(0, start).split("\n").at(-1);
      const indent = before.match(/^\s*/)[0] + (/[{([]\s*$/.test(before) ? "  " : "");
      if (!indent) return;
      e.preventDefault();
      input.setRangeText(`\n${indent}`, start, input.selectionEnd, "end");
      read();
    });
    copy(button, {
      words: () => input.value,
      select() {
        input.focus();
        input.select();
      },
    });
    input.setSelectionRange(0, 0);
    read();
    ready = true;
    return {
      get value() {
        return input.value;
      },
      input,
      set(words) {
        input.value = words;
        input.setSelectionRange(0, 0);
        roll.scrollTop = 0;
        read();
      },
    };
  }

  // ════ 編集ツール ════

  const ARROWS = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  // ── 図形の編集 ── <div class="dent shapes"></div>。移動・拡大縮小・回転・複数選択
  // items は { kind: "rect" | "oval" | "triangle", x, y, w, h, turn, color, name } の配列（x・y は中央。座標の範囲は width × height）
  // change({ one, count, past }) は、選択や図形が変わるたびに呼ぶ（one は 1 つだけ選択しているときの図形、past は元に戻せるかどうか）
  function shapes(
    box,
    { width = 640, height = 400, items = [], selected = [], label = "図", change } = {},
  ) {
    const KIND = { oval: "丸", rect: "四角", triangle: "三角" };
    const CORNERS = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    const SIDES = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    const copyOf = (all) => all.map((s) => ({ ...s }));
    const knob = ([x, y], cls = "") =>
      `<i class="tile ${cls}" data-grip="${x},${y}" style="--a:${(x + 1) / 2};--b:${(y + 1) / 2}"></i>`;
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    box.insertAdjacentHTML(
      "beforeend",
      `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><g></g><path class="guide"/><path class="guide"/></svg>
      <div class="shapes-frame off"><i class="tile turn" data-grip="turn" style="--a:0.5;--b:0"></i>${CORNERS.map((c) => knob(c)).join("")}${SIDES.map((c) => knob(c, "mid")).join("")}</div>
      <i class="shapes-lasso" hidden></i>`,
    );
    const layer = box.querySelector("svg > g");
    const [guideX, guideY] = box.querySelectorAll(".guide");
    const frame = box.querySelector(".shapes-frame");
    const lasso = box.querySelector(".shapes-lasso");
    let list = copyOf(items).map((s) => ({ turn: 0, ...s }));
    let chosen = new Set(selected);
    const past = [];
    let scale = 1; // 座標の 1 が、画面の何 px か

    const spin = (x, y, deg) => {
      const a = (deg * Math.PI) / 180;
      return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    };
    function drawing({ kind, w, h, color }) {
      if (kind === "oval") return `<ellipse rx="${w / 2}" ry="${h / 2}"/>`;
      if (kind === "rect")
        return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(12, w / 4, h / 4)}"/>`;
      const inside = `scale(${1 - 8 / Math.max(16, w)} ${1 - 8 / Math.max(16, h)})`; // 角を丸める線の分だけ、小さくしておく
      return `<path d="M0 ${-h / 2}L${w / 2} ${h / 2}H${-w / 2}z" stroke="${color}" stroke-width="8" stroke-linejoin="round" transform="${inside}"/>`;
    }
    // 回転した図形が収まる、傾きのない枠 [左, 上, 右, 下]
    function edges(s) {
      const points = CORNERS.map(([a, b]) => spin((a * s.w) / 2, (b * s.h) / 2, s.turn));
      const xs = points.map((p) => p[0] + s.x);
      const ys = points.map((p) => p[1] + s.y);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
    function around(some = [...chosen].map((i) => list[i])) {
      const all = some.map(edges);
      const side = (j, f) => f(...all.map((e) => e[j]));
      return [side(0, Math.min), side(1, Math.min), side(2, Math.max), side(3, Math.max)];
    }
    let turned = 0; // まとめて回転している間の、枠の角度
    function target() {
      if (!chosen.size) return null;
      if (chosen.size === 1) return { ...list[[...chosen][0]] };
      const [l, t, r, b] = around();
      return { x: (l + r) / 2, y: (t + b) / 2, w: r - l, h: b - t, turn: turned };
    }

    // 枠。選択を変えると、前の図形から次の図形へ、形を変えながら移動する
    let shown = null;
    let from = null;
    const F = magnet(drawFrame, 1);
    function drawFrame() {
      const to = target();
      frame.classList.toggle("off", !to);
      if (!to) return;
      let v = to;
      if (from && F.x < 1) {
        const mix = (key) => from[key] + (to[key] - from[key]) * F.x;
        const arc = wrap(to.turn - from.turn + 180, 360) - 180; // 近いほうの向きへ回る
        v = { x: mix("x"), y: mix("y"), w: mix("w"), h: mix("h"), turn: from.turn + arc * F.x };
      }
      shown = v;
      frame.classList.toggle("many", chosen.size > 1);
      frame.classList.toggle("tiny", Math.min(v.w, v.h) * scale < 64);
      frame.style.width = `${v.w * scale}px`;
      frame.style.height = `${v.h * scale}px`;
      const [x, y] = [(v.x - v.w / 2) * scale, (v.y - v.h / 2) * scale];
      frame.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${v.turn}deg)`;
    }
    const place = (i) => {
      const { x, y, turn } = list[i];
      const words = `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn})`;
      layer.children[i].setAttribute("transform", words);
    };
    const one = () => (chosen.size === 1 ? list[[...chosen][0]] : null);
    function report() {
      const s = one();
      change?.({
        one: s && { ...s, turn: wrap(Math.round(s.turn), 360) },
        count: chosen.size,
        past: past.length > 0,
      });
    }
    function paint() {
      while (layer.children.length < list.length) {
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        layer.append(g);
      }
      while (layer.children.length > list.length) layer.lastChild.remove();
      list.forEach((s, i) => {
        const g = layer.children[i];
        g.dataset.shape = i;
        g.setAttribute("fill", s.color);
        g.setAttribute("aria-label", s.name ?? KIND[s.kind]);
        g.setAttribute("aria-pressed", chosen.has(i));
        g.innerHTML = drawing(s);
        place(i);
      });
      drawFrame();
      report();
    }
    function save() {
      past.push([copyOf(list), [...chosen]]);
      if (past.length > 50) past.shift();
    }
    function glide(quiet) {
      F.jump(0);
      F.go(1, 160, () => quiet || clack(0.6));
    }
    function choose(all, quiet) {
      const next = new Set(all);
      if (next.size === chosen.size && [...next].every((i) => chosen.has(i))) return;
      from = chosen.size && shown ? { ...shown } : null;
      chosen = next;
      turned = 0;
      [...layer.children].forEach((g, i) => g.setAttribute("aria-pressed", chosen.has(i)));
      if (from && chosen.size) glide(quiet);
      else {
        F.jump(1);
        if (chosen.size && !quiet) clack(0.5);
      }
      report();
    }

    // 移動。ほかの図形の両端と中央、キャンバスの中央にそろうと吸い付いて、線を表示する
    let dragging = null; // 移動を始めたときの図形
    const DX = magnet(shift);
    const DY = magnet(shift);
    function shift() {
      if (!dragging) return;
      for (const i of chosen) {
        list[i].x = dragging[i].x + DX.x;
        list[i].y = dragging[i].y + DY.x;
        place(i);
      }
      drawFrame();
    }
    // 移動中の図形を、移動先まで進めて終わらせる
    function settle() {
      if (!dragging) return;
      DX.jump(DX.to);
      DY.jump(DY.to);
      dragging = null;
      report();
    }
    function marks() {
      const others = list.filter((_, i) => !chosen.has(i)).map(edges);
      return [0, 1].map((j) => [
        [width, height][j] / 2,
        ...others.flatMap((e) => [e[j], (e[j] + e[j + 2]) / 2, e[j + 2]]),
      ]);
    }
    // 7px 以内に吸い付く位置があれば、[そこまでの距離, その位置]
    function near(d, [a, b], all) {
      let best = 7 / scale;
      let found = null;
      for (const v of [a, (a + b) / 2, b])
        for (const mark of all) {
          const gap = Math.abs(mark - v - d);
          if (gap >= best) continue;
          best = gap;
          found = [mark - v, mark];
        }
      return found;
    }
    function guide(x, y) {
      guideX.classList.toggle("on", x != null);
      guideY.classList.toggle("on", y != null);
      if (x != null) guideX.setAttribute("d", `M${x} 0V${height}`);
      if (y != null) guideY.setAttribute("d", `M0 ${y}H${width}`);
    }
    function moveShapes(data, d) {
      if (!data.start) {
        if (data.toggle && !chosen.has(data.shape)) choose([...chosen, data.shape], true);
        data.toggle = false;
        save();
        data.start = around();
        data.marks = marks();
        DX.jump(0);
        DY.jump(0);
        dragging = data.old;
      }
      const keys = [DX, DY].map((m, j) => {
        const found = near(d[j], [data.start[j], data.start[j + 2]], data.marks[j]);
        const was = data.keys?.[j];
        if (!found) {
          if (was == null) m.aim(d[j]);
          else m.go(d[j], 64); // 吸い付いた位置から離れるとき、指へ追いつく
          return null;
        }
        if (was !== found[1]) m.go(found[0], 72, () => clack(0.6));
        return found[1];
      });
      data.keys = keys;
      guide(...keys);
    }
    function turnShapes(data, p) {
      const { frame: f, old } = data;
      const angle = ([x, y]) => (Math.atan2(x - f.x, f.y - y) * 180) / Math.PI;
      let d = angle(p) - angle(data.at);
      const base = chosen.size === 1 ? f.turn : 0;
      const step = Math.round((base + d) / 15) * 15; // 15° ごとに吸い付く
      const hit = Math.abs(base + d - step) < 3.5;
      if (hit) d = step - base;
      if (hit && data.step !== step) clack(0.6);
      data.step = hit ? step : null;
      for (const i of chosen) {
        const [x, y] = spin(old[i].x - f.x, old[i].y - f.y, d);
        Object.assign(list[i], { x: f.x + x, y: f.y + y, turn: old[i].turn + d });
      }
      turned = chosen.size > 1 ? d : 0;
      paint();
    }
    function sizeShapes(data, [dx, dy], keep) {
      const { frame: f, old } = data;
      const [hx, hy] = data.grip.split(",").map(Number);
      if (chosen.size > 1) {
        // 複数選択のときは、つかんだ角の反対側を固定し、縦横比を保って拡大縮小する
        const [ax, ay] = [f.x - (hx * f.w) / 2, f.y - (hy * f.h) / 2];
        const z = Math.max(0.1, ((f.w + hx * dx) / f.w + (f.h + hy * dy) / f.h) / 2);
        for (const i of chosen) {
          const s = old[i];
          const [x, y] = [ax + (s.x - ax) * z, ay + (s.y - ay) * z];
          Object.assign(list[i], { x, y, w: s.w * z, h: s.h * z });
        }
        return paint();
      }
      const [i] = chosen;
      const s = old[i];
      const [lx, ly] = spin(dx, dy, -s.turn); // 図形の向きに合わせた移動量
      let w = Math.max(12, s.w + hx * lx);
      let h = Math.max(12, s.h + hy * ly);
      if (hx && hy && keep) {
        const z = Math.max(w / s.w, h / s.h);
        [w, h] = [s.w * z, s.h * z];
      } else {
        const same = Math.abs(w - h) < 6 / scale; // 縦と横が同じ長さになる位置で吸い付く
        if (same) w = h = hx ? h : w;
        if (same && !data.same) clack(0.6);
        data.same = same;
      }
      const [ox, oy] = spin(((w - s.w) / 2) * hx, ((h - s.h) / 2) * hy, s.turn);
      Object.assign(list[i], { w, h, x: s.x + ox, y: s.y + oy });
      paint();
    }
    function lassoShapes(data, p) {
      const [l, r] = [p[0], data.at[0]].sort((a, b) => a - b);
      const [t, b] = [p[1], data.at[1]].sort((a, b) => a - b);
      lasso.hidden = false;
      lasso.style.cssText = `left:${l * scale}px;top:${t * scale}px;width:${(r - l) * scale}px;height:${(b - t) * scale}px`;
      const hit = list.flatMap((s, i) => {
        const e = edges(s);
        return e[0] < r && e[2] > l && e[1] < b && e[3] > t ? [i] : [];
      });
      const next = new Set([...data.before, ...hit]);
      if (next.size === chosen.size && [...next].every((i) => chosen.has(i))) return;
      choose(next, true);
      tick();
    }
    const point = (e) => {
      const r = box.getBoundingClientRect();
      return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
    };
    grab(box, {
      down(e) {
        const { grip } = e.target.closest("[data-grip]")?.dataset ?? {};
        const { shape } = e.target.closest("[data-shape]")?.dataset ?? {};
        const many = e.shiftKey || e.ctrlKey || e.metaKey;
        settle();
        F.jump(1);
        const data = { at: point(e), old: copyOf(list) };
        if (grip) {
          save();
          return { ...data, grip, frame: target() };
        }
        if (!shape) return { ...data, before: many ? [...chosen] : [] };
        const i = +shape;
        if (!many && !chosen.has(i)) choose([i], true);
        return { ...data, shape: i, toggle: many };
      },
      move({ data }, e) {
        const p = point(e);
        const d = [p[0] - data.at[0], p[1] - data.at[1]];
        if (data.before) lassoShapes(data, p);
        else if (data.grip === "turn") turnShapes(data, p);
        else if (data.grip) sizeShapes(data, d, e.shiftKey);
        else moveShapes(data, d);
      },
      up({ data, moved }, e, cancelled) {
        guide();
        lasso.hidden = true;
        if (data.grip) {
          if (moved && !cancelled) clack(0.5);
          else past.pop();
          if (cancelled) list = data.old;
          turned = 0;
          return paint();
        }
        if (data.before) {
          if (!moved && !data.before.length) choose([], true);
          return;
        }
        if (!moved) {
          const rest = [...chosen].filter((i) => i !== data.shape);
          if (!data.toggle) choose([data.shape]);
          else choose(chosen.has(data.shape) ? rest : [...chosen, data.shape]);
          return;
        }
        if (cancelled) {
          DX.go(0, 128);
          DY.go(0, 128);
          past.pop();
        } else if (!DX.busy && !DY.busy) clack(0.5);
        setTimeout(() => dragging === data.old && settle(), 256);
      },
    });

    function undo() {
      settle();
      const old = past.pop();
      if (!old) return;
      from = shown && { ...shown };
      list = old[0];
      chosen = new Set(old[1]);
      paint();
      if (from && chosen.size) glide(true);
      tell("元に戻しました");
    }
    function remove() {
      if (!chosen.size) return;
      settle();
      save();
      list = list.filter((_, i) => !chosen.has(i));
      chosen = new Set();
      paint();
      clack();
      tell("削除しました");
    }
    function duplicate() {
      if (!chosen.size) return;
      settle();
      save();
      const added = [...chosen].map((i) => ({
        ...list[i],
        x: Math.min(width - 20, list[i].x + 24),
        y: Math.min(height - 20, list[i].y + 24),
      }));
      from = { ...shown };
      chosen = new Set(added.map((_, j) => list.length + j));
      list.push(...added);
      paint();
      glide();
      tell("複製しました");
    }
    // イベントはキャンバス側で受け取る。Chromium は、svg の中の g に focusin を付けると、その g にもフォーカスを当ててしまう
    box.addEventListener("focusin", (e) => {
      const g = e.target.closest("[data-shape]");
      if (g?.matches(":focus-visible") && !chosen.has(+g.dataset.shape)) choose([+g.dataset.shape]);
    });
    box.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      const command = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (d && chosen.size) {
        settle();
        if (!e.repeat) save();
        for (const i of chosen) {
          list[i].x += d[0] * (e.shiftKey ? 10 : 1);
          list[i].y += d[1] * (e.shiftKey ? 10 : 1);
        }
        paint();
      } else if ((e.key === "Delete" || e.key === "Backspace") && chosen.size) remove();
      else if (e.key === "Escape") choose([]);
      else if (command && key === "a") choose(list.map((_, i) => i));
      else if (command && key === "z") undo();
      else return;
      e.preventDefault();
    });
    const fit = () => {
      scale = box.clientWidth / width || 1;
      drawFrame();
    };
    new ResizeObserver(fit).observe(box);
    fit();
    paint();
    let typing = 0;
    return {
      get items() {
        return copyOf(list);
      },
      // 1 つだけ選択している図形の値を変える。続けて変更した分は、まとめて 1 回で元に戻る
      set(values) {
        if (!one()) return;
        settle();
        if (!typing) save();
        clearTimeout(typing);
        typing = setTimeout(() => (typing = 0), 640);
        Object.assign(one(), values);
        paint();
      },
      choose: (all) => choose(all, true),
      undo,
      remove,
      duplicate,
    };
  }

  // 木琴のような短い音。after は何秒後に鳴らすか
  function ping(hz, { after = 0, volume = 0.2 } = {}) {
    try {
      kit.audio();
      kit.note(hz, { level: volume, seconds: 0.5, after, attack: 0.004 });
      kit.note(hz * 3.93, { level: volume * 0.18, seconds: 0.09, after, attack: 0.004 });
    } catch {
      // 音を出せない環境では鳴らさない
    }
  }
  // 再生のボタン。返す関数に再生中かどうかを渡すと、アイコンと名前が変わる
  function playKey(button, press, rest) {
    button.classList.add("play");
    button.innerHTML = glyph(pathOf.play) + glyph(pathOf.pause);
    button.setAttribute("aria-label", "再生");
    button.addEventListener("click", press);
    return (on) => {
      button.classList.toggle("playing", on);
      button.setAttribute("aria-label", on ? rest : "再生");
    };
  }

  // ── ステップシーケンサー ── <div class="dent beats"></div>。ドラッグした範囲がまとめてオンになる。同じ位置をもう一度ドラッグするとオフになる
  // rows は [[段の名前, 音の高さ（Hz）], …]、on は最初からオンにする位置（[段, 拍] の配列）、button は再生のボタン
  function beats(
    box,
    { label = "譜面", rows, cols = 8, on = [], step = 240, button, change } = {},
  ) {
    box.setAttribute("role", "grid");
    box.setAttribute("aria-multiselectable", "true");
    box.setAttribute("aria-label", label);
    box.style.setProperty("--cols", cols);
    const cells = rows.flatMap(([name]) => {
      const row = make('<div role="row"></div>');
      const line = Array.from({ length: cols }, (_, c) => {
        const cell = make('<button type="button" role="gridcell" tabindex="-1"></button>');
        cell.setAttribute("aria-label", `${name}、${c + 1}拍目`);
        cell.setAttribute("aria-selected", "false");
        return cell;
      });
      row.append(...line);
      box.append(row);
      return line;
    });
    box.append(make('<i class="tile"></i>'));
    const head = magnet(setNumber(box, "--at"));
    const isOn = (i) => cells[i].getAttribute("aria-selected") === "true";
    const list = () => cells.flatMap((_, i) => (isOn(i) ? [[Math.floor(i / cols), i % cols]] : []));
    let timer = 0;
    let beat = 0;
    let now = 0; // キーボードでの現在の位置
    cells[0].tabIndex = 0;
    for (const [r, c] of on) cells[r * cols + c].setAttribute("aria-selected", "true");
    function put(i, v) {
      if (isOn(i) === v) return;
      cells[i].setAttribute("aria-selected", v);
      tick();
      change?.(list());
    }
    const sing = (r, volume) => !timer && ping(rows[r][1], { volume });
    function rove(i) {
      cells[now].tabIndex = -1;
      now = i;
      cells[i].tabIndex = 0;
    }
    function spot(e) {
      const r = box.getBoundingClientRect();
      const find = (x, size, n) => clamp(Math.floor(((x - 3) / (size - 6)) * n), 0, n - 1);
      return [
        find(e.clientX - r.left, r.width, cols),
        find(e.clientY - r.top, r.height, rows.length),
      ];
    }
    grab(box, {
      down(e) {
        const [c, r] = spot(e);
        const v = !isOn(r * cols + c);
        put(r * cols + c, v);
        rove(r * cols + c);
        if (v) sing(r);
        return { v, c, r };
      },
      move({ data }, e) {
        // 速くドラッグして飛ばした位置も、線でつないでオンにする
        const [c, r] = spot(e);
        const n = Math.max(Math.abs(c - data.c), Math.abs(r - data.r));
        for (let j = 1; j <= n; j++) {
          const y = Math.round(data.r + ((r - data.r) * j) / n);
          const x = Math.round(data.c + ((c - data.c) * j) / n);
          put(y * cols + x, data.v);
        }
        if (n && data.v) sing(r, 0.12);
        Object.assign(data, { c, r });
      },
      up: () => clack(0.4),
    });
    box.addEventListener("click", (e) => {
      const i = cells.indexOf(e.target.closest("button"));
      if (e.detail || i < 0) return; // ポインターの操作は、上の grab で処理済み
      put(i, !isOn(i));
      if (isOn(i)) sing(Math.floor(i / cols));
    });
    box.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      const c = clamp((now % cols) + d[0], 0, cols - 1);
      const r = clamp(Math.floor(now / cols) + d[1], 0, rows.length - 1);
      rove(r * cols + c);
      cells[now].focus();
    });
    const mark = button && playKey(button, () => (timer ? stop() : play()), "停止");
    function run() {
      if (beat) head.go(beat, 96);
      else head.jump(0);
      rows.forEach(([, hz], r) => {
        const i = r * cols + beat;
        if (!isOn(i)) return;
        ping(hz);
        if (!UI.calm) cells[i].animate([{ scale: 1.14 }, { scale: 1 }], 192);
      });
      beat = (beat + 1) % cols;
      timer = setTimeout(run, step);
    }
    function play() {
      if (timer) return;
      beat = 0;
      box.classList.add("playing");
      mark?.(true);
      run();
    }
    function stop() {
      clearTimeout(timer);
      timer = 0;
      box.classList.remove("playing");
      mark?.(false);
    }
    // 左から順に変わっていく
    function set(on) {
      const want = new Set(on.map(([r, c]) => r * cols + c));
      cells.forEach((_, i) => {
        if (isOn(i) === want.has(i)) return;
        setTimeout(() => put(i, want.has(i)), UI.calm ? 0 : (i % cols) * 24);
      });
      clack();
    }
    document.addEventListener("visibilitychange", () => document.hidden && stop());
    return {
      get on() {
        return list();
      },
      play,
      stop,
      set,
      clear: () => set([]),
    };
  }

  const clock = (s) => [s / 3600, (s / 60) % 60, s % 60].map((v) => two(Math.floor(v))).join(":");

  // ── 波形 ── <div class="dent waveform"></div>。スライダーと同じく、つまみまでの長さが現在の位置
  // bars は波の高さ（0〜1）の配列、length は長さ（秒）、load(ac) は音（AudioBuffer）を返す。button は再生のボタン
  // change(秒, "hh:mm:ss") は、位置が変わるたびに呼ぶ
  function waveform(box, { label = "再生位置", length, bars, load, button, change }) {
    const wave = bars
      .map((v, i) => {
        const h = Math.max(3, clamp(v) * 72);
        return `<rect x="${i * 4 + 0.8}" y="${((72 - h) / 2).toFixed(1)}" width="2.4" height="${h.toFixed(1)}"/>`;
      })
      .join("");
    const svg = `<svg viewBox="0 0 ${bars.length * 4} 72" preserveAspectRatio="none" aria-hidden="true">${wave}</svg>`;
    box.insertAdjacentHTML(
      "beforeend",
      `<i class="tile"></i><input class="vh" type="range" min="0" max="${Math.round(length * 10)}">${svg}${svg}`,
    );
    const input = box.querySelector("input");
    input.setAttribute("aria-label", label);
    const m = magnet(setNumber(box, "--v"));
    let at = 0; // 現在の位置（秒）
    let playing = false;
    let buffer = null;
    let source = null;
    let gain = null;
    let zero = 0; // AudioContext の時計で、0 秒にあたる時刻
    let frame = 0;
    let words = "";
    let notch = -1;
    function show() {
      const next = clock(at);
      input.value = at * 10;
      if (next !== words) input.setAttribute("aria-valuetext", next);
      words = next;
      change?.(at, words);
    }
    function mute() {
      if (!source) return;
      const { ac } = kit.audio();
      gain.gain.setTargetAtTime(0, ac.currentTime, 0.015); // 急に止めると、プツッというノイズが出る
      source.stop(ac.currentTime + 0.08);
      source = null;
    }
    // 音を出せないときも、位置だけは進める
    let time = () => performance.now() / 1000;
    async function sound() {
      mute();
      try {
        const { ac, out } = kit.audio();
        buffer ??= await load(ac);
        if (!playing) return;
        source = ac.createBufferSource();
        gain = ac.createGain();
        gain.gain.value = 0.3;
        source.buffer = buffer;
        source.connect(gain).connect(out);
        source.start(0, at);
        time = () => ac.currentTime;
      } catch {
        time = () => performance.now() / 1000;
      }
      zero = time() - at;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    }
    function run() {
      if (!playing) return;
      at = Math.min(length, time() - zero);
      if (!m.busy) m.aim(at / length);
      show();
      if (at >= length) stop();
      else frame = requestAnimationFrame(run);
    }
    const mark = button && playKey(button, () => (playing ? stop() : play()), "一時停止");
    function hush() {
      cancelAnimationFrame(frame);
      mute();
    }
    function play() {
      if (at >= length - 0.05) {
        at = 0;
        m.go(0, 192);
      }
      playing = true;
      mark?.(true);
      sound();
    }
    function stop() {
      playing = false;
      mark?.(false);
      hush();
    }
    function seek(x, ms) {
      at = clamp(x) * length;
      if (ms) m.go(at / length, ms);
      else m.aim(at / length);
      if (notch !== Math.floor(at * 2)) tick();
      notch = Math.floor(at * 2);
      show();
    }
    m.draw();
    show();
    grab(box, {
      axis: "x",
      down(e) {
        const r = box.getBoundingClientRect();
        const w = r.width - 48;
        const x = (e.clientX - r.left - 24) / w;
        const hit = Math.abs(x - at / length) * w < 22;
        const data = { w, hit, from: at, x: hit ? at / length : x };
        if (!hit && e.pointerType !== "touch") {
          hush();
          seek(x, 160);
        }
        return data;
      },
      move({ dx, first, data }) {
        if (first) hush();
        seek(data.x + dx / data.w, first && !data.hit ? 96 : 0);
      },
      up({ data, moved }, e, cancelled) {
        if (cancelled) {
          if (moved) seek(data.from / length, 128);
        } else {
          if (!moved && !data.hit) seek(data.x, 160);
          clack(0.5);
        }
        if (playing && (moved || !data.hit)) sound();
      },
    });
    input.addEventListener("input", () => {
      at = input.value / 10;
      m.go(at / length, 128);
      show();
      if (playing) sound();
    });
    document.addEventListener("visibilitychange", () => document.hidden && playing && stop());
    return { play, stop, seek: (seconds) => seek(seconds / length, 160) };
  }

  // ── 分割パネル ── <div class="panes"><div>左</div><div>右</div></div>。みぞの中の白いチップをつかんで、左右の幅を変える
  // 左端まで寄せるとたためる。ダブルクリックするか、home（0〜1 か、幅を受け取って返す関数）の位置で、初期の幅に吸い付く
  function panes(box, { label = "仕切り", home = 0.3, min = 104, rest = 112 } = {}) {
    const [left] = box.children;
    const bar = make(
      '<div class="panes-bar" role="separator" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><div class="dent"><i class="tile"></i></div></div>',
    );
    bar.setAttribute("aria-label", label);
    left.after(bar);
    left.classList.add("pane");
    const room = () => box.clientWidth - 40 || 1;
    // 左右の最小の幅（min・rest）。画面が狭くて両方は入らないときは、右を優先する
    const high = () => 1 - Math.min(rest / room(), 0.6);
    const low = () => Math.min(min / room(), high());
    const start = () => clamp(typeof home === "function" ? home(room()) : home, low(), high());
    const X = magnet((x) => {
      box.style.setProperty("--v", x.toFixed(4));
      bar.setAttribute("aria-valuenow", Math.round(x * 100));
    }, start());
    let last = start(); // たたむ前の幅
    let own = false; // 利用者が幅を変えたかどうか
    let tapped = -999;
    new ResizeObserver(() => {
      box.style.setProperty("--room", room());
      box.style.setProperty("--min", (low() * room()).toFixed(1));
      if (own) return;
      last = start();
      X.jump(last);
    }).observe(box);
    X.draw();
    function set(v, ms = 192) {
      own = true;
      v = v < low() * 0.6 ? 0 : clamp(v, low(), high());
      if (v) last = v;
      left.inert = !v;
      X.go(v, ms, () => clack(0.6));
    }
    grab(bar, {
      down() {
        bar.classList.add("go");
        return { from: X.x };
      },
      move({ dx, data }) {
        const v = clamp(data.from + dx / room(), 0, high());
        let stop = null; // 吸い付く位置: たたんだ状態・最小の幅・初期の幅
        if (v < low() * 0.6) stop = 0;
        else if (v < low()) stop = low();
        else if (Math.abs(v - start()) * room() < 10) stop = start();
        if (stop === null) {
          if (data.stop == null) X.aim(v);
          else X.go(v, 64);
        } else if (data.stop !== stop) X.go(stop, stop ? 96 : 160, () => clack(stop ? 0.6 : 1));
        data.stop = stop;
        data.v = stop ?? v;
      },
      up({ data, moved }, e, cancelled) {
        bar.classList.remove("go");
        if (moved) return set(cancelled ? data.from : data.v, 96);
        const twice = performance.now() - tapped < 360;
        tapped = twice ? -999 : performance.now();
        if (twice) set(start(), 224);
        else if (!X.x) set(last, 224);
      },
    });
    bar.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key];
      if (d) set(!X.to && d > 0 ? low() : X.to + d, 128);
      else if (e.key === "Enter" || e.key === " ") set(X.to ? 0 : last, 224);
      else if (e.key === "Home") set(0);
      else if (e.key === "End") set(1);
      else return;
      e.preventDefault();
    });
    return {
      get value() {
        return X.to;
      },
      set,
    };
  }

  // ── ツールバー ── <div class="toolbar"></div>。幅が狭くなると、入りきらないツールが「…」へ吸い込まれる
  // tools は { name, icon（svg の中身）, on, solid（閉じた形のアイコンなら true。オンの間だけ塗る） } の配列。change(番号, オンか) は、押すたびに呼ぶ
  function toolbar(box, { label = "ツールバー", tools, change }) {
    box.setAttribute("role", "toolbar");
    box.setAttribute("aria-label", label);
    const els = tools.map(({ name, icon, on, solid }) => {
      const el = make(
        `<label class="ico"><input class="vh" type="checkbox" role="switch"><span class="dent key sq">${glyph(icon, solid ? "solid" : "")}</span></label>`,
      );
      el.firstElementChild.setAttribute("aria-label", name);
      el.firstElementChild.checked = !!on;
      return el;
    });
    const more = make(
      `<button type="button" class="dent key sq" aria-label="ほかの${label}" aria-haspopup="menu" aria-expanded="false">${glyph(pathOf.more)}</button>`,
    );
    const popup = make('<div class="toolbar-more"><div role="menu"></div></div>');
    const list = popup.firstElementChild;
    list.setAttribute("aria-label", `ほかの${label}`);
    box.append(...els, more, popup);
    const inputs = els.map((el) => el.firstElementChild);
    const n = els.length;
    const place = (el, i, shown) => [
      magnet(setNumber(el, "--at"), i),
      magnet((x) => {
        el.style.setProperty("--in", x.toFixed(3));
        el.classList.toggle("off", x < 0.01);
      }, shown),
    ];
    const places = els.map((el, i) => place(el, i, 1));
    const dots = place(more, n, 0);
    for (const m of [...places, dots].flat()) m.draw();
    let fits = -1; // 表示しているツールの数
    let open = false;
    const presses = inputs.map((input) => {
      const m = magnet(setNumber(input.nextElementSibling, "--p"), +input.checked);
      m.draw();
      return m;
    });
    function set(i, on) {
      inputs[i].checked = on;
      kit.latch(presses[i], on);
      change?.(i, on);
    }
    inputs.forEach((input, i) => input.addEventListener("change", () => set(i, input.checked)));
    const M = magnet((x) => {
      popup.style.setProperty("--m", x.toFixed(4));
      if (!open && x < 0.001) popup.classList.remove("on");
    });
    M.draw();
    function close(back) {
      if (!open) return;
      open = false;
      more.setAttribute("aria-expanded", "false");
      M.go(0, 160);
      if (back) more.focus({ preventScroll: true });
    }
    // 入る数だけ並べ、残りは「…」にまとめる
    function fit() {
      const slot = more.offsetWidth + 8;
      const room = Math.floor((box.clientWidth + 8) / slot);
      if (!box.clientWidth) return;
      const next = room >= n ? n : Math.max(0, room - 1);
      if (next === fits) return;
      const first = fits < 0;
      fits = next;
      const move = ([at, shown], x, on, f) => {
        if (first) {
          at.jump(x);
          shown.jump(on);
        } else {
          at.go(x, 160, f);
          shown.go(on, 128);
        }
      };
      places.forEach((m, i) => {
        inputs[i].tabIndex = i < fits ? 0 : -1;
        move(m, Math.min(i, fits), +(i < fits));
      });
      move(dots, fits, +(fits < n), () => clack(0.4));
      more.tabIndex = fits < n ? 0 : -1;
      close();
    }
    new ResizeObserver(fit).observe(box);
    fit();
    more.addEventListener("click", () => {
      if (open) return close();
      open = true;
      list.replaceChildren(
        ...tools.slice(fits).map(({ name, icon }, j) => {
          const row = make(
            `<button type="button" role="menuitemcheckbox">${glyph(icon)}${glyph(CHECK)}</button>`,
          );
          row.firstElementChild.after(text("span", name));
          row.setAttribute("aria-checked", inputs[fits + j].checked);
          return row;
        }),
      );
      popup.classList.add("on");
      more.setAttribute("aria-expanded", "true");
      M.go(1, 192);
      if (more.matches(":focus-visible")) list.firstElementChild.focus({ preventScroll: true });
    });
    list.addEventListener("click", (e) => {
      const row = e.target.closest("button");
      if (!row) return;
      const i = fits + [...list.children].indexOf(row);
      set(i, !inputs[i].checked);
      row.setAttribute("aria-checked", inputs[i].checked);
      setTimeout(() => close(!e.detail), 160);
    });
    list.addEventListener("keydown", (e) => {
      const rows = [...list.children];
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d) rows[wrap(rows.indexOf(document.activeElement) + d, rows.length)].focus();
      else if (e.key === "Escape") close(true);
      else {
        if (e.key === "Tab") close();
        return;
      }
      e.preventDefault();
    });
    document.addEventListener(
      "pointerdown",
      (e) => !popup.contains(e.target) && !more.contains(e.target) && close(),
      true,
    );
    return { set };
  }

  // ════ 数字とグラフ ════

  // ── 数字カード ── <div class="dent groove cards"></div>。カードを 1 つ選ぶ。items は名前の配列
  // show([{ words, unit, rate }, …]) で数字を表示する（rate は前の期間と比べた増減 %。unit はスクリーンリーダーにだけ使う）
  function cards(box, { label = "数字", items, value = 0, pick }) {
    box.setAttribute("role", "radiogroup");
    box.setAttribute("aria-label", label);
    const group = `plastic-cards-${++ids}`;
    const all = items.map((name, i) => {
      const el = make(
        `<label><input class="vh" type="radio" name="${group}"><span class="it"><small></small><b class="n"></b><span class="trend"></span></span></label>`,
      );
      el.querySelector("small").textContent = name;
      el.firstElementChild.checked = i === value;
      return el;
    });
    box.append(...all);
    const groove = UI.groove(box, { pick });
    return {
      show(list) {
        list.forEach(({ words, unit = "", rate }, i) => {
          const [, number, change] = all[i].lastElementChild.children;
          number.textContent = words;
          change.replaceChildren();
          let more = "";
          if (rate !== undefined) {
            const way = rate < 0 ? '<path d="M12 5v14M6 13l6 6 6-6"/>' : "";
            const icon = way || '<path d="M12 19V5M6 11l6-6 6 6"/>';
            if (rate) change.insertAdjacentHTML("beforeend", glyph(icon));
            change.append(text("span", `${Math.abs(rate)}\u00a0%`, "n"));
            more = rate ? `、前より${Math.abs(rate)} %${rate < 0 ? "減少" : "増加"}` : "、前と同じ";
          }
          all[i].firstElementChild.setAttribute(
            "aria-label",
            `${items[i]}、${words}${unit}${more}`,
          );
        });
        groove.sync?.();
      },
    };
  }

  // ── 棒グラフ ── <div class="dent chart"></div>。選択した棒の下に、白いチップの列を表示する
  // show({ values, axis, top, lines, words, say }) で内容を表示する。axis は横軸の文字、top は目盛りの最大値、lines は目盛りの分割数、
  // words(値) は目盛りと棒の近くに表示する文字（初期値は 1.2k のような短縮表記）、say(番号) は読み上げる文言。pick(番号) は、選択が変わるたびに呼ぶ
  // 目盛りは常に 0 から始める。棒に触れている間だけ、棒の上に値を小さく表示する
  function chart(box, { label = "グラフ", pick } = {}) {
    box.insertAdjacentHTML(
      "beforeend",
      '<i class="tile"></i><div class="chart-lines" aria-hidden="true"></div><div class="chart-bars" aria-hidden="true"></div><div class="chart-axis" aria-hidden="true"></div><span class="chart-tip float n" aria-hidden="true"></span><input class="vh" type="range" min="0">',
    );
    const [, lines, bars, axis, tip, input] = box.children;
    input.setAttribute("aria-label", label);
    let n = 0;
    let at = 0;
    let say = String;
    let from = [];
    let to = [];
    let sizes = []; // 棒の値
    let wordsOf = String;
    let side = 48; // 目盛りの数を表示する、左側の幅
    // 値のツールチップ。k 番目の棒の上に表示する（-1 で消す）
    function peek(k) {
      tip.classList.toggle("on", k >= 0);
      if (k < 0) return;
      tip.textContent = wordsOf(sizes[k]);
      const half = tip.offsetWidth / 2;
      const x = side + ((k + 0.5) * (box.clientWidth - side - 8)) / n;
      tip.style.left = `${clamp(x, half + 4, box.clientWidth - half - 4)}px`;
      tip.style.setProperty("--tall", to[k]);
    }
    const A = magnet(setNumber(box, "--at"));
    const H = magnet((x) =>
      [...bars.children].forEach((bar, i) => {
        const [a, b] = [from[i] ?? 0, to[i] ?? 0];
        bar.style.setProperty("--height", (a + (b - a) * x).toFixed(4));
      }),
    );
    // 目盛りの最大値。2 つか 3 つに分けても、きりのよい数になるようにする
    function nice(v) {
      if (v <= 0) return 1;
      const p = 10 ** Math.floor(Math.log10(v));
      return [1, 1.5, 2, 3, 4, 6, 8, 10].find((k) => k * p >= v) * p;
    }
    // 0 から最大値までの分割数
    const parts = (top) => {
      const lead = top / 10 ** Math.floor(Math.log10(top));
      return [1.5, 3, 6].some((k) => Math.abs(k - lead) < 1e-9) ? 3 : 2;
    };
    function read() {
      input.value = at;
      input.setAttribute("aria-valuetext", say(at));
      [...bars.children].forEach((bar, i) => bar.classList.toggle("at", i === at));
      pick?.(at);
    }
    function choose(i, ms = 128) {
      i = clamp(i, 0, n - 1);
      if (i === at) return;
      at = i;
      tick();
      A.go(i, ms);
      read();
    }
    let ready = false;
    function show({
      values,
      axis: names = [],
      top = nice(Math.max(...values)),
      lines: count = parts(top),
      words = (v) => short(v),
      say: sayAs = (i) => `${names[i] ?? ""} ${words(values[i])}`,
    }) {
      say = sayAs;
      sizes = values;
      wordsOf = words;
      from =
        values.length === n ? to.map((v, i) => (from[i] ?? 0) + (v - (from[i] ?? 0)) * H.x) : [];
      if (values.length !== n) {
        n = values.length;
        at = n - 1;
        input.max = at;
        box.style.setProperty("--n", n);
        bars.innerHTML = values.map((_, i) => `<i style="--b:${i}"></i>`).join("");
        A.jump(at);
      }
      axis.replaceChildren(
        ...values.map((_, i) => {
          const el = text("span", names[i] ?? "", /\d/.test(names[i]) ? "n" : "");
          el.style.setProperty("--b", i);
          return el;
        }),
      );
      to = values.map((v) => v / top);
      lines.style.setProperty("--lines", count);
      lines.replaceChildren(
        ...Array.from({ length: count + 1 }, (_, j) => {
          const line = text("span", words((top * j) / count), "n");
          line.style.setProperty("--g", j / count);
          return line;
        }),
      );
      measure();
      if (ready) {
        H.jump(0);
        H.go(1, 256, () => clack(0.5));
      } else H.jump(1);
      ready = true;
      read();
    }
    // 左側の幅を、最も長い数に合わせる
    function measure() {
      const widest = Math.max(0, ...[...lines.children].map((line) => line.offsetWidth));
      if (!widest) return; // まだ表示されていない
      side = widest + 20;
      box.style.setProperty("--side", `${side}px`);
    }
    new ResizeObserver(measure).observe(box);
    document.fonts?.ready.then(measure);
    const under = (e) => {
      const r = box.getBoundingClientRect();
      return clamp(Math.floor(((e.clientX - r.left - side) / (r.width - side - 8)) * n), 0, n - 1);
    };
    box.addEventListener("pointerdown", (e) => peek(under(e)));
    box.addEventListener("pointermove", (e) => peek(under(e)));
    box.addEventListener("pointerup", (e) => e.pointerType === "touch" && peek(-1));
    for (const type of ["pointerleave", "pointercancel"])
      box.addEventListener(type, () => peek(-1));
    input.addEventListener("focus", () => input.matches(":focus-visible") && peek(at));
    input.addEventListener("blur", () => peek(-1));
    grab(box, {
      axis: "x",
      down(e) {
        if (e.pointerType !== "touch") choose(under(e), 192);
      },
      move: (g, e) => choose(under(e), 96),
      up({ moved }, e, cancelled) {
        if (cancelled) return;
        if (!moved) choose(under(e), 192);
        clack(0.5);
      },
    });
    input.addEventListener("input", () => {
      choose(+input.value);
      peek(at);
    });
    return {
      get at() {
        return at;
      },
      show,
      choose,
    };
  }

  kit.auto[".fold"] = fold;
  Object.assign(
    UI,
    kit.publish({
      number,
      combo,
      color,
      datetime,
      table,
      fold,
      snippet,
      code,
      shapes,
      beats,
      waveform,
      panes,
      toolbar,
      cards,
      chart,
    }),
    { ping, calc, clock, paint },
  );
})();
