/* Proto（白いプラスチック調の UI）の土台と基本の部品。plastic-ui.css と一緒に使う。使い方は README.md

   動きのルール
   - 部品はどれも位置を表す数値を 1 つだけ持つ（magnet）。色・文字の濃さ・アイコンもその数値から決めるので、変化がずれない
   - 最初は重く、近いほど速く、行き先に着いたら跳ね返らずに止まる
   - 途中で行き先が変わったときや指を離したときは、現在の位置と速さから続ける（止まったり飛んだりしない） */
(() => {
  "use strict";
  if (typeof document === "undefined") return; // サーバー側で読み込まれたときは何もしない

  // ── 共通の関数 ──
  const root = document.documentElement;
  // 動きを減らすか。初期状態は OS の設定に合わせ、UI.still(true / false) で変えられる
  const slow = matchMedia("(prefers-reduced-motion: reduce)");
  const calm = { matches: slow.matches };
  root.classList.toggle("still", calm.matches);
  const PUSH = "cubic-bezier(.1,.5,.5,1)";
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const wrap = (a, n) => ((a % n) + n) % n;
  const ENDS = ["pointerup", "pointercancel"];
  // 矢印キーの方向。並びは右と下で次へ進み、数は上と右で増える
  const NEXT = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  const MORE = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };
  const X = (e) => e.clientX;
  const Y = (e) => e.clientY;
  const setNumber = (el, name) => (x) => el.style.setProperty(name, x.toFixed(4));
  const change = (input) => input.dispatchEvent(new Event("change", { bubbles: true }));
  const icon = (paths, cls = "") =>
    `<svg ${cls && `class="${cls}"`} viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const CHECK = '<path pathLength="1" d="M5 13l5 5 9-11"/>';
  const CROSS = '<path pathLength="1" d="M7 7l10 10M17 7L7 17"/>';
  const TURN = '<path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4"/>'; // 押すと選択肢が開くことを示すアイコン
  const glyph = (paths, cls = "") => icon(paths, `glyph ${cls}`);
  const make = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  // 文字列だけを入れた要素（呼び出し側の文言を HTML として解釈しない）
  const text = (tag, words, cls = "") => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = words;
    return el;
  };
  // 入力された全角の数字や記号を、半角に変換する
  const half = (words) => words.normalize("NFKC").replace(/[−ー―‐]/g, "-");
  const flash = (el, ms = 160) => {
    if (!calm.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], ms);
  };
  // ボタンの文字を、フェードで切り替える
  function word(button, words) {
    const el = button.querySelector(".lb");
    if (el.textContent === words) return;
    el.textContent = words;
    flash(el);
  }
  // 指の長押しで、OS のメニューを表示しない。マウスの右クリックでは、ブラウザーのメニューを表示する
  let touching = false;
  document.addEventListener("pointerdown", (e) => (touching = e.pointerType !== "mouse"), true);
  const quiet = (e) => touching && e.preventDefault();
  // 指が部品の外へ出ても、イベントを受け取る
  function capture(el, id) {
    try {
      el.setPointerCapture(id);
    } catch {
      // すでに離れているポインター
    }
  }
  // ドラッグの後に発生する click は、押したと見なさない。返す関数を、ドラッグの終了時に呼ぶ
  function afterDrag(el) {
    let stopAt = -999;
    el.addEventListener(
      "click",
      (e) => {
        if (!e.detail || performance.now() - stopAt > 300) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
    return () => (stopAt = performance.now());
  }

  // 選択した設定を保存し、次に開いたときも使う（この端末の中だけ）。保存できない環境では何もしない
  const memory = {
    get(name) {
      try {
        return JSON.parse(localStorage.getItem(`proto.${name}`));
      } catch {
        return null;
      }
    },
    set(name, value) {
      try {
        localStorage.setItem(`proto.${name}`, JSON.stringify(value));
      } catch {
        // 保存できない環境
      }
    },
  };

  // スクリーンリーダーにだけ伝える（画面には表示しない）
  let voice;
  function tell(text) {
    if (!voice) {
      voice = document.createElement("span");
      voice.className = "vh";
      voice.setAttribute("role", "status");
      document.body.append(voice);
    }
    voice.textContent = "";
    requestAnimationFrame(() => (voice.textContent = text));
  }

  // ── 音（初期状態はオフ）──
  // 操作のたびに鳴らすと、すばやく動かしたときに音が重なって濁って聞こえる。
  // そのため、ドラッグ中の音は 64ms に 1 回までにし、速く動かすほど小さくする
  let sound = false;
  let ac;
  let out;
  let noise;
  function audio() {
    if (!ac) {
      ac = new AudioContext();
      out = ac.createDynamicsCompressor();
      out.threshold.value = -18;
      out.ratio.value = 12;
      out.attack.value = 0.002;
      out.release.value = 0.08;
      out.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 0.014);
      noise = ac.createBuffer(1, n, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 5;
    }
    if (ac.state !== "running") ac.resume(); // iPhone では、電話の後などにも停止する
  }
  function play(sing) {
    if (!sound) return;
    try {
      audio();
      sing();
    } catch {
      // 音を出せない環境では鳴らさない
    }
  }
  function click(frequency, volume) {
    const source = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    source.buffer = noise;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 1.4;
    gain.gain.value = volume * 4;
    source.connect(filter).connect(gain).connect(out);
    source.start();
  }
  // attack は、鳴り始めてから最大の音量になるまでの時間（秒）
  function note(frequency, { level, seconds, after = 0, attack = 0, fall, type = "sine" }) {
    const tone = ac.createOscillator();
    const gain = ac.createGain();
    const t = ac.currentTime + after;
    tone.type = type;
    tone.frequency.setValueAtTime(frequency, t);
    if (fall) tone.frequency.exponentialRampToValueAtTime(frequency / 2, t + seconds);
    gain.gain.setValueAtTime(attack ? 0 : level, t);
    if (attack) gain.gain.linearRampToValueAtTime(level, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    tone.connect(gain).connect(out);
    tone.start(t);
    tone.stop(t + seconds);
  }
  let tickAt = 0;
  let clackAt = 0;
  // 項目を 1 つ通過するごとの音
  function tick() {
    const now = performance.now();
    const gap = now - tickAt;
    if (gap < 64) return;
    tickAt = now;
    play(() => click(2800, gap < 128 ? 0.05 : 0.1));
  }
  // 吸い付いて止まったときの音
  function clack(volume = 1) {
    const now = performance.now();
    if (now - clackAt < 48 || (volume < 0.7 && now - tickAt < 64)) return;
    clackAt = tickAt = now;
    play(() => {
      click(2600, 0.34 * volume);
      note(170, { level: 0.5 * volume, seconds: 0.05, fall: true });
      note(3300, { level: 0.05 * volume, seconds: 0.04 });
    });
  }
  // 結果の音。押したときの音とは別で、成功は 2 音で高くなり、失敗は 2 音で低くなる
  function chime(ok) {
    const [a, b] = ok ? [784, 1175] : [294, 208];
    play(() => {
      note(a, { level: 0.16, seconds: 0.09, type: "triangle" });
      note(b, { level: 0.16, seconds: 0.18, after: 0.08, type: "triangle" });
    });
  }

  // ── 磁石のような動き ──
  const near = (t) => 1 - (1 - t ** 2.2) ** 1.25;
  const live = new Set();
  let beat = 0;
  function frame(now) {
    beat = 0;
    for (const m of [...live]) m.step(now);
    if (live.size && !beat) beat = requestAnimationFrame(frame);
  }
  // 位置を 1 つの数値で管理する。draw(位置, 速さ) が、その値に合わせて描画する
  function magnet(draw, x = 0) {
    let v = 0; // 速さ（1ms あたり）
    let run = null; // 現在の動き
    let last = -1e9; // 最後に動いた時刻
    const m = {
      get x() {
        return x;
      },
      get v() {
        return run || performance.now() - last < 48 ? v : 0;
      },
      get busy() {
        return !!run;
      },
      get to() {
        return run && "b" in run ? run.b : x;
      },
      draw() {
        draw(x, 0);
      },
      step(now) {
        const p = run;
        if (!p) return;
        const t = Math.max(0, now - p.t0);
        const next = p.f(Math.min(t, p.ms));
        if (now > last) {
          v = (next - x) / (now - last);
          last = now;
        }
        x = next;
        if (t < p.ms && !p.until?.(x)) return draw(x, v);
        run = null;
        live.delete(m);
        if (t >= p.ms) {
          v = 0;
          last = -1e9;
        }
        draw(x, 0);
        p.done?.();
      },
      play(p) {
        // 移動中なら、最後に動いた時刻から数える（1 フレーム止まって見えるのを防ぐ）
        const t = performance.now();
        const moving = t - last < 32;
        run = p;
        p.t0 = moving ? last : t;
        if (!moving) last = t;
        live.add(m);
        if (!beat) beat = requestAnimationFrame(frame);
      },
      stop() {
        const speed = m.v;
        run = null;
        live.delete(m);
        v = speed;
      },
      jump(b) {
        run = null;
        live.delete(m);
        v = 0;
        last = -1e9;
        x = b;
        draw(x, 0);
      },
      // 行き先 b へ吸い付く
      go(b, ms = 192, done) {
        const a = x;
        const w = m.v;
        const d = b - a;
        if (calm.matches || Math.abs(d) < 0.002) {
          m.jump(b);
          done?.();
          return;
        }
        if (w * d > 0) ms = Math.max(48, Math.min(ms, (5 * d) / w));
        m.play({
          b,
          ms,
          done,
          f(t) {
            const u = Math.min(1, t / ms);
            return a + (this.b - a) * near(u) + w * ms * u * (1 - u) ** 2;
          },
        });
      },
      // 指に追従する（吸い付いている途中なら、行き先だけを変える）
      aim(b) {
        if (run && "b" in run) {
          run.b = b;
          return;
        }
        const now = performance.now();
        if (run) m.stop();
        v = (b - x) / clamp(now - last, 8, 64);
        last = now;
        x = b;
        draw(x, v);
      },
      // 押している間、行き先へ少しだけ寄る（徐々に遅くなる）
      lean(b) {
        if (calm.matches) return;
        const a = x;
        m.play({
          b,
          ms: 384,
          f(t) {
            return a + (this.b - a) * (1 - (1 - Math.min(1, t / 384)) ** 3);
          },
        });
      },
      // スワイプした速さのまま流れて、行き先で止まる
      toss(b, w, done) {
        const a = x;
        const d = b - a;
        if (calm.matches || !d) {
          m.jump(b);
          done?.();
          return;
        }
        const ms = clamp((2.4 * d) / w, 160, 512);
        m.play({
          b,
          ms,
          done,
          f(t) {
            return a + (this.b - a) * (1 - (1 - Math.min(1, t / ms)) ** 2.4);
          },
        });
      },
    };
    return m;
  }
  // 遠いほど少し長くかける（px → ms）
  const reach = (px) => (px <= 48 ? 128 : px <= 180 ? 192 : 256);
  // 動きを減らす設定では、移動させず、新しい位置にフェードで表示する
  const appear = (el) => {
    if (calm.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 128 });
  };

  // オンとオフに合わせて、0 と 1 の間を動かす
  const latch = (m, on) => m.to !== +on && m.go(+on, 192, () => clack(on ? 1 : 0.5));

  // ── 長い文字列 ── 欄に入りきらない文字列を、折り返しも省略もせず、欄の中を横にスクロールして読む
  // 続きがある側の端をぼかす（.before・.after）。文字列を入れ替えた後は、返す f() を呼んで更新する
  const widths = new ResizeObserver((all) => all.forEach(({ target }) => target.ends?.()));
  function slip(el) {
    el.classList.add("slip");
    el.ends = () => {
      const rest = el.scrollWidth - el.clientWidth;
      el.classList.toggle("before", el.scrollLeft > 1);
      el.classList.toggle("after", rest - el.scrollLeft > 1);
    };
    el.addEventListener("scroll", el.ends, { passive: true });
    widths.observe(el);
    return el.ends;
  }

  // ── 無効な部品 ──
  // disabled にすると、キーボードでフォーカスできず、押したときに理由も表示できない。そのため aria-disabled を付ける（見た目は同じ）
  const OFF = '[aria-disabled="true"]';
  const isOff = (el) => el.matches(`:disabled, ${OFF}`);
  // why は、押したときに表示する文言（「先に写真を選んでください」など）。"" か false を渡すと有効に戻す
  function lock(el, why) {
    if (why) {
      el.setAttribute("aria-disabled", "true");
      el.dataset.why = why === true ? "" : why;
      if (why !== true) el.setAttribute("aria-description", why);
    } else {
      for (const name of ["aria-disabled", "data-why", "aria-description"])
        el.removeAttribute(name);
    }
  }
  const offAt = (target) => {
    const el = target.closest?.(`${OFF}, label, .fader`);
    if (!el || el.matches(OFF)) return el;
    const input = el.control ?? el.querySelector("input");
    return input?.matches(OFF) ? input : null;
  };
  const explain = (el) => el.dataset.why && notice.show({ words: el.dataset.why });
  let pressedOff = null; // 押し始めた時点で、すでに無効だった部品
  document.addEventListener("pointerdown", (e) => (pressedOff = offAt(e.target)), true);
  document.addEventListener(
    "click",
    (e) => {
      const el = offAt(e.target);
      if (!el) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.detail || pressedOff === el) explain(el); // 押し続けて端の値に達したときは、表示しない
    },
    true,
  );

  // ── ポインター操作 ──
  // 指の速さ（px/ms）。最後の 80ms だけから計算する
  function speedo(coord = X) {
    let q = [];
    const trim = (t) => (q = q.filter((a) => t - a[0] <= 80));
    return {
      add(e) {
        q.push([e.timeStamp, coord(e)]);
        trim(e.timeStamp);
      },
      get(e) {
        trim(e ? e.timeStamp : q.at(-1)?.[0]);
        if (q.length < 2) return 0;
        const [a, b] = [q[0], q.at(-1)];
        return b[0] - a[0] < 6 ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
      },
    };
  }
  // 行き先までの半分までは指の半分以下しか動かず、半分を超えると次へ吸い付く
  const stick = (f, k) => {
    const h = clamp((f - k) * 2, -1, 1);
    return k + Math.sign(h) * Math.abs(h) ** 1.4 * 0.22;
  };
  // 複数の停止位置（0〜n-1）を、ドラッグで選ぶ。pitch は停止位置の間隔（px）
  function pull(area, m, { n, get, set, pitch, start, coord = X }) {
    let g = null;
    const dragged = afterDrag(area);
    const cap = (v) => clamp(v, 0, n - 1);
    const back = () => {
      if (!g && m.to !== get()) m.go(get(), 128);
    };
    area.addEventListener("pointerdown", (e) => {
      if (g || e.button || area.matches(`:has(input:is(:disabled, ${OFF}))`)) return;
      const from = get();
      g = { x: coord(e), from, at: from, moved: false, id: e.pointerId, s: speedo(coord) };
      g.drag = start ? start(e) !== false : true;
      g.s.add(e);
      addEventListener("pointermove", move);
      for (const type of ENDS) addEventListener(type, end);
    });
    function move(e) {
      if (e.pointerId !== g.id || !g.drag) return;
      g.s.add(e);
      const moved = coord(e) - g.x;
      const first = !g.moved;
      if (first && Math.abs(moved) < 5) return;
      g.moved = true;
      const f = g.from + moved / pitch();
      const k = cap(Math.round(f));
      const to = calm.matches ? k : cap(stick(f, k));
      if (k !== g.at) {
        g.at = k;
        m.held = true;
        set(k);
        m.held = false;
        m.go(to, 128, () => clack());
      } else if (first) m.go(to, 96);
      else m.aim(to);
    }
    function end(e) {
      if (e.pointerId !== g.id) return;
      removeEventListener("pointermove", move);
      for (const type of ENDS) removeEventListener(type, end);
      const o = g;
      const v = o.s.get(e);
      g = null;
      if (!o.moved) {
        setTimeout(back, 160);
        return;
      }
      dragged();
      // すばやくスワイプしたら、速さに応じて先まで進める
      if (e.type === "pointerup" && Math.abs(v) > Math.min(0.4, pitch() * 0.006)) {
        const far = Math.max(1, Math.round((Math.abs(v) * 200) / pitch()));
        const k = cap(o.at + Math.sign(v) * far);
        if (k !== o.at) {
          set(k);
          return;
        }
      }
      const off = Math.abs(m.x - o.at) > 0.02;
      m.go(o.at, 128, () => off && clack(0.7));
    }
  }
  // ドラッグで動かす部品の共通処理。down が値を返すと、それを g.data に保持する（false なら始めない）。
  // 5px 動いたら move、離したら up を呼ぶ（中断したときは cancelled が true）。g.dx・g.dy は移動量、g.vx・g.vy は離したときの速さ
  function grab(el, { down, move, up, axis }) {
    let g = null;
    const dragged = afterDrag(el);
    el.addEventListener("pointerdown", (e) => {
      if (e.button || g || el.matches(`:has(input:is(:disabled, ${OFF}))`)) return;
      const data = down?.(e);
      if (data === false) return;
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false, data };
      g.sx = speedo(X);
      g.sy = speedo(Y);
      g.sx.add(e);
      g.sy.add(e);
      addEventListener("pointermove", drag);
      for (const type of ENDS) addEventListener(type, end);
    });
    function finish(e, cancelled) {
      const o = g;
      g = null;
      removeEventListener("pointermove", drag);
      for (const type of ENDS) removeEventListener(type, end);
      if (o.moved) dragged();
      o.vx = o.sx.get(e);
      o.vy = o.sy.get(e);
      up?.(o, e, cancelled);
    }
    function drag(e) {
      if (e.pointerId !== g?.id) return;
      g.sx.add(e);
      g.sy.add(e);
      g.dx = e.clientX - g.x;
      g.dy = e.clientY - g.y;
      g.first = !g.moved;
      if (g.first) {
        if (Math.hypot(g.dx, g.dy) < 5) return;
        // 横にだけ動く部品の上を、指で縦にスクロールしたとき。値を変えずに、ページのスクロールを優先する
        if (axis === "x" && e.pointerType === "touch" && Math.abs(g.dy) > Math.abs(g.dx)) {
          finish(e, true);
          return;
        }
        g.moved = true;
        capture(el, g.id);
      }
      move?.(g, e);
    }
    const end = (e) => {
      if (e.pointerId === g?.id) finish(e, e.type === "pointercancel");
    };
  }
  // 押し続けると値が連続して変わるボタン（− と ＋）。少し待ってから、一定の速さで 1 つずつ変える
  function repeat(button, f) {
    let timer = 0;
    let count = 0;
    let held = false; // 押し続けて、すでに値を変えた後かどうか
    const go = () => {
      if (isOff(button)) return;
      count++;
      f();
      timer = setTimeout(go, count < 2 ? 400 : 64);
    };
    button.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      count = 0;
      // 指は、ページをスクロールし始めるときにも触れる。長く押したときだけ、連続して変える
      if (e.pointerType !== "touch") return go();
      timer = setTimeout(() => {
        count = 1;
        go();
      }, 400);
    });
    for (const type of [...ENDS, "pointerleave"])
      button.addEventListener(type, () => {
        held = count > 0;
        clearTimeout(timer);
      });
    button.addEventListener("click", (e) => {
      if (held && e.detail) held = false;
      else f();
    });
    button.addEventListener("contextmenu", quiet);
  }
  // 回転する列（横スクロール・回転式の数字）。ゆっくり動かすと 1 つずつ吸い付き、スワイプすると流れて、遅くなった位置で吸い付く
  function roller(
    box,
    { coord, size, draw, min = -Infinity, max = Infinity, x = 0, hold, tap, land },
  ) {
    const cap = (v) => clamp(v, min, max);
    let g = null;
    let seen = Math.round(x);
    let loud = false;
    let aim = seen;
    const m = magnet((p, v) => {
      const k = Math.round(p);
      if (k !== seen) {
        seen = k;
        if (loud && (g || k !== aim)) tick(); // 停止位置では clack だけを鳴らす
      }
      draw(p, v * size());
    }, x);
    function go(k, ms = 128, quiet) {
      loud = !quiet;
      aim = cap(Math.round(k));
      const far = Math.abs(aim - m.x) > 0.01;
      m.go(aim, ms, () => {
        loud = false;
        if (quiet) return;
        if (far) clack();
        land?.(aim);
      });
    }
    // 慣性で流れる。停止位置は離したときに決めておき、行き過ぎて戻ることがないようにする
    function coast(v) {
      const a = m.x;
      const S = size();
      let to = cap(Math.round(a + v * 384));
      if ((to - a) * v <= 0) to = cap(to + Math.sign(v));
      if (calm.matches || (to - a) * v <= 0) {
        go(to);
        return;
      }
      const tau = clamp((to - a) / v, 160, 640);
      loud = true;
      aim = to;
      m.play({
        b: to,
        ms: 6000,
        until: (p) => Math.abs(to - p) < 1.2,
        done: () => go(to, 256),
        f(t) {
          const e = Math.exp(-t / tau);
          const w = ((to - a) / tau) * e;
          const p = to - (to - a) * e;
          // 遅いほど、1 つごとに強く吸い付く
          const q = 0.5 * Math.max(0, 1 - (Math.abs(w) * S) / 2) * Math.min(1, t / 128);
          return p - (q * Math.sin(2 * Math.PI * p)) / (2 * Math.PI);
        },
      });
    }
    box.addEventListener("pointerdown", (e) => {
      if (e.button || g) return;
      const run = loud && m.busy;
      m.stop();
      box.setPointerCapture?.(e.pointerId);
      const k = Math.round(m.x);
      g = { id: e.pointerId, p: coord(e), from: m.x, f: m.x, k, moved: false, run };
      g.loose = run ? 1 : 0;
      g.s = speedo(coord);
      g.s.add(e);
      hold?.();
    });
    box.addEventListener("pointermove", (e) => {
      if (!g || e.pointerId !== g.id) return;
      g.s.add(e);
      const o = coord(e) - g.p;
      if (!g.moved && Math.abs(o) < 5) return;
      g.moved = true;
      g.f = g.from - o / size();
      loud = true;
      // 速く動かすほど、吸い付きを弱めて指に追従させる
      g.loose = Math.max(g.loose * 0.94, clamp((Math.abs(g.s.get()) - 0.35) / 0.5));
      const k = Math.round(g.f);
      const c = cap(k);
      const s = stick(g.f, c);
      const to = calm.matches ? c : cap(s + (cap(g.f) - s) * g.loose);
      if (k !== g.k) {
        g.k = k;
        if (g.loose < 0.5 && !calm.matches) {
          m.go(to, 128, () => clack(0.5));
          return;
        }
      }
      m.aim(to);
    });
    const end = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const o = g;
      const up = e.type === "pointerup";
      const v = up ? o.s.get(e) : 0;
      g = null;
      if (!o.moved) go(m.x + (up && !o.run ? tap(e) : 0));
      else if (Math.abs(v) > 0.45) coast((-v * (1 + Math.min(0.8, Math.abs(v) * 0.25))) / size());
      else go(o.f);
    };
    for (const type of ENDS) box.addEventListener(type, end);
    return {
      m,
      go,
      halt() {
        if (!loud) return;
        loud = false;
        m.stop();
      },
      get busy() {
        return !!g || loud;
      },
      get aim() {
        return loud && m.busy ? aim : Math.round(m.x);
      },
      draw() {
        m.draw();
      },
    };
  }

  // 位置が大きく変わる要素（画面の端に付けられるツールバー・引き出し）。現在の表示位置から、move() の後の位置へ動かす
  const flights = new WeakMap();
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  function fly(el, move, ms) {
    let s = flights.get(el);
    if (!s) {
      s = { x: 0, y: 0 };
      s.m = magnet((p) => (el.style.translate = p ? `${s.x * p}px ${s.y * p}px` : ""));
      flights.set(el, s);
    }
    const a = middle(el);
    s.m.jump(0);
    move();
    const b = middle(el);
    s.x = a[0] - b[0];
    s.y = a[1] - b[1];
    const d = Math.hypot(s.x, s.y);
    if (d < 1) return;
    if (calm.matches) {
      appear(el);
      return;
    }
    s.m.jump(1);
    s.m.go(0, ms ?? reach(d), () => clack());
  }

  // ── ツールチップ ── アイコンだけのボタンの名前を、長押し・ホバー・キーボードのフォーカスのときだけ表示する
  // 表示する文言は data-name か aria-label。親要素に data-names="off"（表示しない）・"side"（横に表示する）を付けられる
  // ツールチップの上にマウスを移しても消えず、Esc で消える。指の長押しで名前を表示したときは、ボタンの操作を実行しない
  const names = (() => {
    let el;
    let timer = 0;
    let shown = null; // 名前を表示しているボタン
    let down = false;
    let follow = null; // ドラッグ中に、チップが移動した先の項目
    let peekAt = -999; // 指の長押しで名前を表示し、離した時刻
    const find = (e) => e.target.closest?.(".it, .key, .ico, .clear, .handle, .nudge");
    const textOf = (b) => {
      const mode = b.closest("[data-names]")?.dataset.names;
      if (mode === "off") return "";
      if (b.dataset.name) return b.dataset.name;
      if (!mode && b.innerText.trim()) return "";
      return (b.matches("[aria-label]") ? b : b.querySelector("[aria-label]"))?.ariaLabel ?? "";
    };
    let was = 0;
    const slide = magnet((x) => (el.style.translate = x ? `${x}px 0` : ""));
    function show(b) {
      const text = textOf(b);
      if (!text) return hide();
      clearTimeout(timer);
      if (!el) {
        el = document.createElement("div");
        el.className = "name float";
        el.setAttribute("aria-hidden", "true");
        document.body.append(el);
      }
      el.textContent = text;
      const r = b.getBoundingClientRect();
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      let x = r.left + r.width / 2 - w / 2;
      let y = r.top - h - 14;
      let side = "over";
      if (b.closest('.vt, [data-names="side"]')) {
        side = r.left > innerWidth / 2 ? "left" : "right";
        x = side === "left" ? r.left - w - 14 : r.right + 14;
        y = r.top + r.height / 2 - h / 2;
      } else if (y < 4) {
        side = "under";
        y = r.bottom + 14;
      }
      el.dataset.side = side;
      x = clamp(x, 6, innerWidth - w - 6);
      // 隣のボタンへは、消さずに移動する
      const near = shown && Math.abs(parseFloat(el.style.top) - y) < 1;
      const from = near ? was + slide.x - x : 0;
      was = x;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.add("on");
      slide.jump(from);
      slide.go(0, 160);
      shown = b;
    }
    function hide() {
      clearTimeout(timer);
      shown = null;
      el?.classList.remove("on");
    }
    document.addEventListener("pointerdown", (e) => {
      hide();
      down = true;
      follow = null;
      const b = find(e);
      if (b && e.pointerType !== "mouse") timer = setTimeout(() => show(follow ?? b), 384);
    });
    for (const type of ENDS)
      addEventListener(type, () => {
        if (down && shown && touching) peekAt = performance.now();
        down = false;
        hide();
      });
    document.addEventListener(
      "click",
      (e) => {
        if (!e.detail || performance.now() - peekAt > 300) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true,
    );
    document.addEventListener("keydown", (e) => e.key === "Escape" && hide(), true);
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse" || down) return;
      const b = find(e);
      clearTimeout(timer);
      if (b ? b === shown : shown && el.contains(e.target)) return;
      if (!b) timer = setTimeout(hide, 96);
      else if (shown) show(b);
      else timer = setTimeout(show, 512, b);
    });
    document.addEventListener("focusin", (e) => {
      if (e.target.matches?.(":focus-visible")) {
        const b = find(e);
        if (b) show(b);
      }
    });
    document.addEventListener("focusout", hide);
    addEventListener("scroll", hide, { passive: true, capture: true });
    // 長押しで名前を表示するとき、OS のメニューを表示しない
    document.addEventListener("contextmenu", (e) => {
      const b = find(e);
      if (b && textOf(b)) quiet(e);
    });
    return {
      follow(b) {
        if (!down) return;
        follow = b;
        if (shown) show(b);
      },
    };
  })();

  // ── お知らせ ── 画面の下に 1 枚だけ表示する。閉じる × が常に付く
  //   notice.show({ words: "コピーしました" })                       操作の結果。文字数に応じた時間で自動的に消える
  //   notice.show({ words, kind: "bad", label: "再試行", go })       ボタンが付いていても、自動的に消える。ボタンと同じ操作を、ほかの場所でもできるようにする
  //   notice.show({ words, stay: true })                             操作と関係なく発生した通知。閉じるまで残る
  // kind は "good"（成功）か "bad"（失敗）で、色と形の異なるアイコンが付く。words は文字列か要素。返す { close } で、その 1 件だけを閉じられる
  // 閉じるまで残るお知らせが複数あるときは、最新の 1 件と「ほか2件」を表示する。横か下へスワイプしても閉じられる
  const notice = (() => {
    let el, mark, words, more, button, M, X;
    let kept = []; // 閉じるまで残るお知らせ。後ろほど新しい
    let now = null; // 表示中のお知らせ
    let timer = 0;
    let left = 0; // 残り時間
    let from = 0;
    function build() {
      el = make(
        `<div class="board notice" role="group" aria-label="お知らせ"><span class="state-mark" hidden></span><p></p><small hidden></small><button type="button" class="dent key pill" hidden><span class="lb"></span></button><button type="button" class="clear" aria-label="閉じる">${icon(CROSS)}</button></div>`,
      );
      [mark, words, more, button] = el.children;
      M = magnet((x) => {
        el.style.setProperty("--m", x.toFixed(4));
        if (now || x > 0.001 || !el.classList.contains("on")) return;
        el.classList.remove("on");
        el.hidePopover?.();
      });
      X = magnet(setNumber(el, "--x"));
      el.addEventListener("pointerenter", wait);
      el.addEventListener("focusin", wait);
      el.addEventListener("pointerleave", count);
      el.addEventListener("focusout", count);
      button.addEventListener("click", () => {
        const { go } = now;
        close(now);
        go?.();
      });
      el.lastElementChild.addEventListener("click", () => close(now));
      grab(el, {
        move({ dx, dy }) {
          if (Math.abs(dx) > Math.abs(dy)) X.aim(dx);
          else M.aim(dy > 0 ? Math.max(0, 1 - dy / 90) : 1 + Math.min(0.06, -dy / 900));
        },
        up({ moved, dx, dy, vx, vy }, e, cancelled) {
          if (!moved || !now) return;
          const w = el.offsetWidth;
          const flung = Math.abs(vx) > 0.5 && Math.abs(dx) > 16;
          if (!cancelled && (Math.abs(dx) > w * 0.35 || flung)) {
            const item = now;
            X.go(Math.sign(dx) * (w / 2 + innerWidth / 2 + 20), 192, () => {
              M.jump(0);
              X.jump(0);
              close(item);
            });
            return;
          }
          X.go(0, 128);
          if (!cancelled && (dy > 40 || (vy > 0.4 && dy > 8))) close(now);
          else M.go(1, 128);
        },
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && el.contains(document.activeElement)) close(now);
      });
      // ダイアログが開いている間は、そのダイアログの中に入れて最前面に表示する（外にあると操作できない）
      if (el.showPopover) el.popover = "manual";
      document.addEventListener("close", (e) => e.target.contains?.(el) && place(), true);
    }
    function place() {
      const host = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
      if (el.parentNode !== host) host.append(el);
      if (el.showPopover && !el.matches(":popover-open")) el.showPopover();
    }
    function close(item) {
      if (!item) return;
      kept = kept.filter((one) => one !== item);
      if (item !== now) return paint();
      clearTimeout(timer);
      timer = 0;
      now = null;
      if (kept.length) return put(kept.at(-1), true);
      if (el.contains(document.activeElement)) document.activeElement.blur();
      M.go(0, 192);
    }
    function count() {
      clearTimeout(timer);
      timer = 0;
      if (!left || !now || el.matches(":hover, :focus-within")) return;
      from = performance.now();
      timer = setTimeout(() => close(now), left);
    }
    function wait() {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      left = Math.max(1536, left - (performance.now() - from));
    }
    function paint() {
      const n = kept.filter((one) => one !== now).length;
      more.hidden = !n;
      more.textContent = n ? `ほか${n}件` : "";
    }
    function put(item, back) {
      const { kind, label, say = label, ms } = item;
      const was = now ?? back;
      now = item;
      mark.hidden = !kind;
      mark.classList.toggle("bad", kind === "bad");
      mark.innerHTML = kind ? icon(kind === "bad" ? CROSS : CHECK) : "";
      words.replaceChildren(item.words);
      button.hidden = !label;
      if (label) {
        button.firstElementChild.textContent = label;
        button.setAttribute("aria-label", say);
      }
      paint();
      left = ms;
      if (was) for (const part of [mark, words, button]) flash(part);
      else X.jump(0);
      place();
      el.classList.add("on");
      M.go(1, 224, () => clack(0.6));
      count();
    }
    function show({ words: what, kind, label, say, go, stay, ms }) {
      if (!el) build();
      const plain = typeof what === "string" ? what : what.textContent;
      // 自動で消えるお知らせは、文字数から表示時間を計算する（長い文ほど長く表示する）
      const item = { words: what, kind, label, say, go };
      item.ms = ms ?? (stay ? 0 : 3072 + 128 * plain.length);
      if (!item.ms) kept.push(item);
      put(item);
      tell(label ? `${plain}。${say ?? label}できます` : plain);
      if (kind) chime(kind === "good");
      return { close: () => close(item) };
    }
    return { show, hide: () => close(now) };
  })();

  // ── コピーする ──
  // ブラウザーに拒否されたら、従来の方法でコピーする。コピーできたかどうかを返す
  async function write(words) {
    try {
      await navigator.clipboard.writeText(words); // http のページでは clipboard を使えない
      return true;
    } catch {
      const el = text("pre", words);
      el.style.cssText =
        "position:fixed;left:-999em;top:0;user-select:text;-webkit-user-select:text";
      const back = document.activeElement;
      document.body.append(el);
      getSelection().selectAllChildren(el);
      try {
        return document.execCommand("copy");
      } catch {
        return false;
      } finally {
        getSelection().removeAllRanges();
        el.remove();
        back?.focus({ preventScroll: true });
      }
    }
  }
  // コピーのボタン。アイコンだけ（コードブロックの右上など）なら、結果はボタンのアイコンで示す。words はコピーする文字列を返す
  //   <button type="button" class="dent key sq copy" aria-label="コピー"></button>
  // ID やカラーコードなどの値は、値自体をボタンにする。押すとその値をコピーし、お知らせを表示する
  //   <button type="button" class="dent key n">#49E0B2</button>
  // コピーできないときは select を呼び、手動でコピーできるように文字を選択する
  function copy(button, { words, select, say = "コピーしました" } = {}) {
    const value = button.textContent.trim();
    if (value) button.setAttribute("aria-description", "コピー");
    else button.insertAdjacentHTML("afterbegin", glyph('<path d="M9 9h11v11H9zM15 9V4H4v11h5"/>'));
    button.addEventListener("click", async () => {
      const ok = await write(words?.() ?? button.textContent.trim());
      if (ok && value) notice.show({ words: say, kind: "good" });
      else if (ok) done(button, say);
      else if (select) {
        select();
        tell("選択しました");
      } else notice.show({ words: "コピーできませんでした", kind: "bad" });
    });
  }

  // ── 1 つを選ぶ（みぞ）──
  // 中身が <label><input type="radio"><span class="it"> なら設定の選択、<button class="it"> ならページの切り替えやツール。
  // どちらも、チップは 1 枚だけで、選択した項目まで移動する
  function groove(box, options = {}) {
    const inputs = [...box.querySelectorAll("input[type=radio]")];
    const items = inputs.length
      ? inputs.map((i) => i.closest("label"))
      : [...box.querySelectorAll(".it")];
    const radio = !!inputs.length || box.getAttribute("role") === "radiogroup";
    const vertical = () => box.matches(".vt, .list");
    const coord = (e) => (vertical() ? e.clientY : e.clientX);
    const n = items.length;
    let at = inputs.length
      ? Math.max(
          0,
          inputs.findIndex((i) => i.checked),
        )
      : (options.at ?? 0);
    const chip = document.createElement("i");
    chip.className = box.classList.contains("tint") ? "slug" : "slug tile";
    box.prepend(chip);

    // 項目の配列。位置と大きさを測っておき、チップはその間を移動する
    let places = [];
    const measure = () => {
      const b = box.getBoundingClientRect();
      // 開く途中のダイアログの中では、表示上の大きさが縮んでいるため、元の大きさに換算して測る
      const k = box.offsetWidth / b.width || 1;
      places = items.map((el) => {
        const r = el.getBoundingClientRect();
        const list = vertical()
          ? [r.top - b.top, r.height, r.width]
          : [r.left - b.left, r.width, r.height];
        return list.map((v) => (Math.abs(k - 1) < 0.01 ? v : v * k));
      });
    };
    const placeAt = (x) => {
      const i = Math.floor(clamp(x, 0, n - 1));
      const [a, b] = [places[i], places[Math.min(i + 1, n - 1)]];
      return [0, 1, 2].map((k) => lerp(a[k], b[k], clamp(x - i)));
    };
    // 項目の並び自体が変わるとき（広がるナビゲーション）のずれ。1 → 0 で、現在の表示位置から新しい位置へ動く
    let skew = [0, 0];
    let shifts = [];
    const slide = magnet((p) => {
      draw(m.x);
      items.forEach((el, i) => {
        const x = (shifts[i] || 0) * p;
        el.firstElementChild.style.translate = Math.abs(x) > 0.05 ? `${x}px 0` : "";
      });
    });
    function draw(x) {
      const [start, length, cross] = placeAt(x);
      const s = start + skew[0] * slide.x + 3;
      const l = Math.max(0, length + skew[1] * slide.x - 6);
      const w = Math.max(0, cross - 6);
      chip.style.transform = vertical() ? `translate(3px, ${s}px)` : `translate(${s}px, 3px)`;
      chip.style.width = `${vertical() ? w : l}px`;
      chip.style.height = `${vertical() ? l : w}px`;
      items.forEach((el, i) =>
        el.style.setProperty("--near", clamp(1 - Math.abs(i - x)).toFixed(3)),
      );
    }
    const m = magnet(draw, at);
    const pitch = () => Math.abs(places[n - 1][0] - places[0][0]) / (n - 1) || 1;
    const put = () => {
      measure();
      m.draw();
    };

    const mark = () =>
      items.forEach((el, i) => {
        const on = i === at;
        el.classList.toggle("on", on);
        if (inputs.length) return;
        if (radio) {
          el.setAttribute("aria-checked", on);
          el.tabIndex = on ? 0 : -1;
        } else if (on) el.setAttribute("aria-current", "page");
        else el.removeAttribute("aria-current");
      });
    // k 番目を選ぶ。quiet なら、アニメーションなしで合わせる
    function select(k, quiet) {
      if (k === at) return;
      const from = at;
      const ms = reach(Math.abs(k - from) * pitch());
      const spread = box.classList.contains("spread") && !quiet && !calm.matches;
      const seen = spread && placeAt(m.x).map((v, i) => v + (skew[i] || 0) * slide.x);
      const iconAt = () => items.map((el) => el.firstElementChild.getBoundingClientRect().left);
      const was = spread && iconAt();
      at = k;
      mark();
      if (spread) {
        slide.jump(0);
        measure();
        const now = placeAt(m.x);
        skew = [seen[0] - now[0], seen[1] - now[1]];
        shifts = iconAt().map((x, i) => was[i] - x);
        slide.jump(1);
        slide.go(0, ms);
      } else measure();
      if (quiet) m.jump(k);
      else if (!m.held) {
        if (calm.matches) appear(chip);
        m.go(k, ms, () => clack());
      }
      names.follow(items[k]);
      options.pick?.(k, ms, Math.sign(k - from));
    }

    mark();
    put();
    new ResizeObserver(put).observe(box);
    document.fonts?.ready.then(put);
    pull(box, m, {
      n,
      pitch,
      coord,
      get: () => at,
      set(k) {
        if (!inputs.length) return select(k);
        inputs[k].checked = true;
        change(inputs[k]);
      },
      start(e) {
        const k = items.findIndex((el) => el.contains(e.target));
        if (k < 0 || k === at) return !box.classList.contains("list");
        m.lean(at + (Math.sign(k - at) * 8) / pitch());
        return false;
      },
    });
    if (inputs.length)
      box.addEventListener("change", () => select(inputs.findIndex((i) => i.checked)));
    else {
      box.addEventListener("click", (e) => {
        const k = items.indexOf(e.target.closest(".it"));
        if (k === at) options.again?.();
        else if (k >= 0) select(k);
      });
      box.addEventListener("keydown", (e) => {
        const d = NEXT[e.key];
        if (!d) return;
        e.preventDefault();
        const k = clamp(at + d, 0, n - 1);
        select(k);
        items[k].focus();
      });
    }
    return {
      items,
      select,
      put,
      // フォームの reset など、プログラムで値が変わった後に呼ぶ
      sync: () => inputs.length && select(inputs.findIndex((i) => i.checked)),
      get at() {
        return at;
      },
    };
  }

  // ── スイッチ・チェックボックス・オンにできるボタン ──
  function toggle(label) {
    const input = label.querySelector("input");
    const channel = label.querySelector(".chan");
    const get = () => +(input.checked && !isOff(input)); // 無効な間は、常にオフの位置にする
    const travel = () => channel.offsetWidth - channel.offsetHeight || 36; // チップの移動距離
    const m = magnet(setNumber(channel, "--on"), get());
    const sync = () => {
      if (m.held || get() === m.to) return;
      appear(channel.firstElementChild);
      m.go(get(), 128, () => clack());
    };
    m.draw();
    input.addEventListener("change", sync);
    pull(label, m, {
      n: 2,
      get,
      pitch: travel,
      start: () => m.lean(input.checked ? 1 - 6 / travel() : 6 / travel()),
      set(k) {
        input.checked = !!k;
        change(input);
      },
    });
    return { sync };
  }
  function check(label) {
    const input = label.querySelector("input");
    const box = input.nextElementSibling;
    if (!box.firstElementChild) box.innerHTML = icon(CHECK);
    const get = () => +(input.checked && !isOff(input));
    const m = magnet(setNumber(box, "--p"), get());
    const sync = () => latch(m, get());
    m.draw();
    input.addEventListener("change", sync);
    return { sync };
  }
  // <button aria-pressed> のオンとオフを切り替える
  const pressed = new WeakMap();
  function press(button, on = button.getAttribute("aria-pressed") !== "true") {
    if (!pressed.has(button))
      pressed.set(
        button,
        magnet(setNumber(button, "--p"), +(button.getAttribute("aria-pressed") === "true")),
      );
    button.setAttribute("aria-pressed", on);
    latch(pressed.get(button), on);
    return on;
  }
  // アイコンだけの設定（テーマ・音）。アイコンが --t で形を変える
  function morph(label, { value = (input) => +input.checked } = {}) {
    const input = label.querySelector("input");
    const box = input.nextElementSibling;
    const m = magnet(setNumber(box, "--t"), value(input));
    const sync = () => {
      appear(box.firstElementChild);
      m.go(value(input), 256, () => clack(0.6));
    };
    m.draw();
    input.addEventListener("change", sync);
    return { sync };
  }

  // ── スライダー ──
  // <div class="dent fader" data-unit="%"><input type="range"></div>。.mag を付けると 25 % ごとに吸い付く
  // 横に現在の値の入力欄が付き、直接入力もできる。数値を表示しない場合は data-number="off"
  function fader(box, options = {}) {
    const input = box.querySelector("input");
    const mag = box.classList.contains("mag");
    const range = () => input.max - input.min;
    const at = () => (input.value - input.min) / range();
    const m = magnet(setNumber(box, "--v"), at());
    let g = null;
    let last = input.value;
    let own = false; // 自分が発生させたイベントかどうか
    let endAt = -999;
    const field = box.dataset.number === "off" ? null : numberOf();
    // 現在の値の入力欄。Enter を押すか、フォーカスが外れると反映する
    function numberOf() {
      const { unit = "" } = box.dataset;
      const el = make(
        '<div class="dent field"><input class="n" type="text" inputmode="decimal" autocomplete="off"><span aria-hidden="true"></span></div>',
      );
      const [typed, tail] = el.children;
      const name = input.getAttribute("aria-label") ?? input.labels?.[0]?.textContent.trim() ?? "";
      typed.setAttribute("aria-label", `${name}の数${unit && `、${unit}`}`);
      tail.textContent = unit;
      el.classList.toggle("measured", !!unit);
      el.style.setProperty("--w", `${Math.max(input.min.length, input.max.length)}ch`);
      const row = make('<div class="level"></div>');
      box.replaceWith(row);
      row.append(box, el);
      const take = () => {
        const v = parseFloat(half(typed.value));
        const from = input.value;
        if (!Number.isNaN(v) && !isOff(input)) put(clamp(v, +input.min, +input.max), 192);
        typed.value = input.value;
        if (input.value !== from) send("change");
      };
      typed.addEventListener("focus", () => typed.select());
      typed.addEventListener("blur", take);
      typed.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (e.key === "Enter") take();
        else if (e.key === "Escape") typed.value = input.value;
        else if (d && !isOff(input)) {
          put(+input.value + d * (+input.step || 1), 96);
          send("change");
          typed.value = input.value;
        } else return;
        e.preventDefault();
        typed.select();
      });
      return { el, typed };
    }
    const say = () => {
      if (field) {
        if (document.activeElement !== field.typed) field.typed.value = input.value;
        field.typed.readOnly = isOff(input);
        field.el.classList.toggle("flat", isOff(input));
      }
      options.show?.(input.value, isOff(input));
    };
    function send(type) {
      own = true;
      input.dispatchEvent(new Event(type, { bubbles: true }));
      own = false;
    }
    // 値を設定して、チップを動かす。ms がなければ指に追従し、あれば吸い付く
    function put(value, ms, fast) {
      input.value = value;
      if (input.value !== last) {
        const step = (v) => Math.floor(v / 5);
        const passed = step(last) !== step(input.value);
        last = input.value;
        if (mag && last % 25 === 0 && !fast) clack(0.6);
        else if (passed) tick();
        send("input");
      }
      say();
      if (ms) m.go(at(), ms);
      else m.aim(at());
    }
    function drag(e, ms) {
      let value = +input.min + clamp((e.clientX - g.off - g.left) / g.width) * range();
      if (mag) {
        const stop = Math.round(value / 25) * 25;
        if (Math.abs(value - stop) <= 4) {
          value = stop;
          if (String(stop) !== last) ms ||= 96;
        } else if (last % 25 === 0) ms ||= 96;
      }
      put(value, ms, Math.abs(g.s.get()) > 0.4);
    }
    box.addEventListener("pointerdown", (e) => {
      if (e.button || g || isOff(input)) return;
      const r = box.getBoundingClientRect();
      const [left, width] = [r.left + 24, r.width - 48];
      const off = e.clientX - left - at() * width;
      g = { id: e.pointerId, x: e.clientX, left, width, from: input.value, moved: false };
      g.off = Math.abs(off) <= 22 ? off : 0; // つまみの近くをつかんだら、ずれを保ったまま動かす
      g.s = speedo();
      g.s.add(e);
      capture(e.target, e.pointerId);
      // 指で触れたときは、横に動かすか離すまで値を変えない（縦のスクロールで変わらないように）
      if (e.pointerType !== "touch") drag(e, 192);
      else if (!g.off) m.lean(at() + (Math.sign(off) * 8) / width);
    });
    box.addEventListener("pointermove", (e) => {
      if (e.pointerId !== g?.id) return;
      g.s.add(e);
      const first = !g.moved;
      if (first && Math.abs(e.clientX - g.x) < 4) return;
      g.moved = true;
      drag(e, first ? 128 : 0);
    });
    const end = (e) => {
      if (e.pointerId !== g?.id) return;
      const o = g;
      const speed = o.s.get(e);
      if (e.type === "pointercancel") put(o.from, 128);
      else if (!o.moved) drag(e, 192);
      else if (Math.abs(speed) >= 0.5) {
        // スワイプすると、速さに応じて先へ流れる
        let to = +input.value + ((speed * 192) / o.width) * range();
        const stop = Math.round(to / 25) * 25;
        if (mag && Math.abs(to - stop) < 10) to = stop;
        input.value = to;
        last = input.value;
        send("input");
        say();
        m.toss(at(), speed / o.width, () => clack(0.7));
      }
      g = null;
      endAt = performance.now();
      if (input.value !== o.from) send("change");
    };
    for (const type of ENDS) box.addEventListener(type, end);
    // どのブラウザーでも同じ動きになるように、値は指の位置から計算する。標準の動作が設定する値は、
    // ドラッグ中と離した直後は使わない。キーボードやスクリーンリーダーからの変更はそのまま使う
    const native = () => g || performance.now() - endAt < 80;
    box.addEventListener(
      "input",
      (e) => {
        if (own) return;
        e.stopPropagation();
        const value = input.value;
        input.value = last;
        if (isOff(input)) return explain(input);
        if (!native()) put(value, 128);
      },
      true,
    );
    box.addEventListener("change", (e) => !own && native() && e.stopPropagation(), true);
    m.draw();
    box.classList.toggle("flat", isOff(input));
    say();
    return {
      sync() {
        last = input.value;
        box.classList.toggle("flat", isOff(input));
        say();
        m.go(at(), 192);
      },
    };
  }
  // 縦のスライダー（0〜1）。<div class="dent vfader" role="slider" tabindex="0"><i class="tile"></i></div>
  function vfader(box, { value = 0, stops = [], step = 0.02, text, input } = {}) {
    let v = value;
    const m = magnet(setNumber(box, "--v"), v);
    const label = () => {
      box.setAttribute("aria-valuenow", Math.round(v * 100));
      if (text) box.setAttribute("aria-valuetext", text(v));
    };
    const set = (x, ms) => {
      v = clamp(x);
      label();
      if (ms) m.go(v, ms);
      else m.jump(v);
    };
    function user(x, ms) {
      x = clamp(x);
      if (x === v) return;
      const hit = stops.includes(x);
      v = x;
      label();
      if (ms) m.go(v, ms, () => hit && clack(0.7));
      else {
        m.aim(v);
        tick();
      }
      input?.(v);
    }
    const near2 = stops.length > 3 ? 0.13 : 0.045;
    const snap = (x) => stops.find((s) => Math.abs(s - x) < near2) ?? x;
    const at = (e) => {
      const r = box.getBoundingClientRect();
      return snap(1 - (e.clientY - r.top - 22) / (r.height - 44));
    };
    let id = null;
    box.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      id = e.pointerId;
      box.setPointerCapture(id);
      user(at(e), 192);
    });
    box.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const x = clamp(at(e));
      user(x, stops.includes(x) ? 96 : 0);
    });
    for (const type of ENDS) box.addEventListener(type, () => (id = null));
    box.addEventListener("keydown", (e) => {
      const d = MORE[e.key];
      const x = e.key === "Home" ? 0 : e.key === "End" ? 1 : d && v + d * step;
      if (x === undefined) return;
      e.preventDefault();
      user(x, 96);
    });
    m.draw();
    label();
    return {
      set,
      get value() {
        return v;
      },
    };
  }

  // ── 横スクロール ── items は内容の HTML。輪になっていて、どこまでも送れる
  let blurs;
  // 速く流れている間だけ、動く方向にぼかす
  function smear(el, axis, v) {
    const b = calm.matches ? 0 : clamp((Math.abs(v) - 1) * 5, 0, axis === "x" ? 16 : 14);
    if (b <= 0.5) {
      el.style.filter = "";
      return;
    }
    if (!blurs) {
      const one = (id, box) => `<filter id="plastic-smear-${id}" ${box}><feGaussianBlur/></filter>`;
      document.body.insertAdjacentHTML(
        "beforeend",
        `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
          ${one("x", 'x="0" width="1" y="0" height="1"')}${one("y", 'x="0" width="1" y="0" height="1"')}</svg>`,
      );
      blurs = {
        x: document.querySelector("#plastic-smear-x > *"),
        y: document.querySelector("#plastic-smear-y > *"),
      };
    }
    blurs[axis].setAttribute(
      "stdDeviation",
      axis === "x" ? `${b.toFixed(1)} 0` : `0 ${b.toFixed(1)}`,
    );
    el.style.filter = `url(#plastic-smear-${axis})`;
  }
  let count = 0;
  function rail(box, { items, labels = items, at = 0, pick, prev, next }) {
    const n = items.length;
    const id = `rail${++count}`;
    box.setAttribute("role", "listbox");
    box.setAttribute("aria-orientation", "horizontal");
    box.tabIndex = 0;
    box.innerHTML = `<i class="lens ${box.classList.contains("tint") ? "" : "tile"}"></i><div class="strip">${items
      .map(
        (html, k) =>
          `<div class="it" role="option" id="${id}-${k}" aria-label="${labels[k]}">${html}</div>`,
      )
      .join("")}</div>`;
    const strip = box.lastElementChild;
    const all = [...strip.children];
    const size = () => all[0].offsetWidth || 1;
    const draw = (x, v) => {
      const seen = box.offsetWidth / size() / 2 + 1;
      all.forEach((el, j) => {
        const o = wrap(j - x + n / 2, n) - n / 2;
        const far = Math.abs(o) > seen;
        el.style.visibility = far ? "hidden" : "";
        if (far) return;
        el.style.transform = `translateX(${(o * 100).toFixed(2)}%)`;
        el.style.setProperty("--near", clamp(1 - Math.abs(o) * 1.4).toFixed(3));
      });
      smear(strip, "x", v);
    };
    const mark = (k) => {
      all.forEach((el, i) => el.setAttribute("aria-selected", i === k));
      box.setAttribute("aria-activedescendant", `${id}-${k}`);
    };
    const R = roller(box, {
      coord: X,
      size,
      draw,
      x: at,
      land(x) {
        const k = wrap(x, n);
        if (k === at) return;
        at = k;
        mark(k);
        pick?.(k);
      },
      tap(e) {
        const r = box.getBoundingClientRect();
        return Math.round((e.clientX - r.left - r.width / 2) / size());
      },
    });
    mark(at);
    R.draw();
    new ResizeObserver(() => R.draw()).observe(box);
    box.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      R.go(R.aim + d, 192);
    });
    for (const [button, d] of [
      [prev, -1],
      [next, 1],
    ]) {
      if (!button) continue;
      button.addEventListener("click", () => R.go(R.aim + d, 192));
      // 押している間、少しだけ寄る
      button.addEventListener("pointerdown", () => {
        if (!R.busy) R.m.lean(Math.round(R.m.x) + d * 0.1);
      });
      for (const type of [...ENDS, "pointerleave"])
        button.addEventListener(type, () =>
          setTimeout(() => {
            if (!R.busy) R.go(Math.round(R.m.x), 128, true);
          }, 160),
        );
    }
    return {
      get at() {
        return at;
      },
    };
  }

  // ── 回転式の数字 ── <div class="wheel" role="spinbutton" tabindex="0" aria-label="分">
  // 0〜max を繰り返す。hold は触れ始めたとき、land は値が確定したときに呼ぶ
  function wheel(box, { max, value = 0, hold, land }) {
    box.innerHTML = '<span aria-hidden="true"></span>'.repeat(7);
    const rows = [...box.children];
    const digits = String(max).length;
    const height = () => rows[0].offsetHeight || 1;
    const loop = max + 1;
    const draw = (x, v) => {
      const k = Math.round(x);
      const h = height();
      rows.forEach((row, i) => {
        const q = k + i - 3;
        const text = String(wrap(q, loop)).padStart(digits, "0");
        if (row.textContent !== text) row.textContent = text;
        row.style.transform = `translateY(${((q - x) * h).toFixed(2)}px)`;
      });
      smear(box, "y", v);
    };
    const R = roller(box, {
      coord: Y,
      size: height,
      draw,
      x: value,
      hold,
      land,
      tap(e) {
        const r = box.getBoundingClientRect();
        return Math.round((e.clientY - r.top - r.height / 2) / height());
      },
    });
    box.setAttribute("aria-valuemin", 0);
    box.setAttribute("aria-valuemax", max);
    box.setAttribute("aria-valuenow", value);
    box.addEventListener("keydown", (e) => {
      const at = wrap(R.aim, loop);
      const d = { ...MORE, PageUp: 5, PageDown: -5, Home: -at, End: max - at }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      hold?.();
      R.go(R.aim + d, 192);
    });
    new ResizeObserver(() => R.draw()).observe(box);
    R.draw();
    return {
      get value() {
        return wrap(R.aim, loop);
      },
      get busy() {
        return R.busy;
      },
      halt: R.halt,
      // プログラムで動かす（時計を進めるときなど）。近い方向へ回る
      set(v, jump) {
        box.setAttribute("aria-valuenow", v);
        if (R.busy) return;
        const from = Math.round(R.m.to);
        let d = v - wrap(from, loop);
        if (Math.abs(d) > loop / 2) d -= Math.sign(d) * loop;
        if (jump) R.m.jump(v);
        else if (d || R.m.to !== from) R.go(from + d, Math.abs(d) > 1 ? 256 : 192, true);
      },
    };
  }

  // ── 増減 ── <div class="counter" aria-label="人数"><button>−</button><span class="num"><span class="n"></span>人</span><button>＋</button></div>
  // 押し続けると連続して変わる。数字にキーボードでフォーカスすると、上下の矢印キーか数字の入力でも変えられる
  function counter(box, { min = 0, max = 9, value = min, input } = {}) {
    const [minus, plus] = [...box.querySelectorAll("button")];
    const reel = document.createElement("span");
    reel.setAttribute("aria-hidden", "true");
    for (let i = min; i <= max; i++) reel.insertAdjacentHTML("beforeend", `<i>${i}</i>`);
    const num = box.querySelector(".num");
    const cell = num.querySelector(".n");
    const unit = num.textContent.trim();
    cell.style.width = `${String(max).length}ch`;
    cell.append(reel);
    num.tabIndex = 0;
    num.setAttribute("role", "spinbutton");
    num.setAttribute("aria-label", box.getAttribute("aria-label") ?? "");
    num.setAttribute("aria-valuemin", min);
    num.setAttribute("aria-valuemax", max);
    box.dataset.names = "off";
    const m = magnet(
      (x) => (reel.style.transform = `translateY(${((min - x) * 1.3).toFixed(4)}em)`),
      value,
    );
    const mark = () => {
      num.setAttribute("aria-valuenow", value);
      num.setAttribute("aria-valuetext", value + unit);
      lock(minus, value === min && `${min}より小さくできません`);
      lock(plus, value === max && `${max}より大きくできません`);
    };
    const set = (v) => {
      const next = clamp(v, min, max);
      if (next === value) return;
      value = next;
      appear(reel);
      m.go(value, 192);
      mark();
      input?.(value);
    };
    repeat(minus, () => set(value - 1));
    repeat(plus, () => set(value + 1));
    let typed = "";
    let timer = 0;
    num.addEventListener("keydown", (e) => {
      const d = MORE[e.key];
      if (d) set(value + d);
      else if (e.key === "Home") set(min);
      else if (e.key === "End") set(max);
      else if (/^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
        // 続けて入力した数字は、1 つの数として扱う
        clearTimeout(timer);
        timer = setTimeout(() => (typed = ""), 1024);
        typed = (typed + e.key).slice(-String(max).length);
        set(+typed);
      } else return;
      e.preventDefault();
    });
    m.draw();
    mark();
    return {
      get value() {
        return value;
      },
      set,
    };
  }

  // ── 折りたたみ ── <div class="dent bay"><div class="inside">…</div><div class="lid"><button class="grip">…
  function bay(box) {
    const lid = box.querySelector(".lid");
    const grip = box.querySelector(".grip");
    const m = magnet(setNumber(box, "--o"), +box.classList.contains("open"));
    const open = () => box.classList.contains("open");
    const pitch = () => box.offsetWidth - 64;
    const put = (on) => {
      box.classList.toggle("open", on);
      grip.setAttribute("aria-expanded", on);
      appear(lid);
      if (!m.held) m.go(+on, 256, () => clack());
    };
    m.draw();
    grip.setAttribute("aria-expanded", open());
    grip.addEventListener("click", () => put(!open()));
    pull(box, m, {
      n: 2,
      pitch,
      get: () => +open(),
      set: (k) => put(!!k),
      start: () => m.lean(open() ? 1 - 8 / pitch() : 8 / pitch()),
    });
    return { put };
  }

  // ── 長押し ── <div class="hold"><button class="dent key deep" aria-label="削除">アイコン</button></div>
  // 元に戻す・削除・送信・保存だけに使う。通常の押下では動作せず、1024ms 押し続けて円が閉じたら done を呼ぶ。途中で離すと円が戻る
  // キーボードでは、Enter か Space を押し続ける。ツールチップは表示されないので、見てわかるアイコンにする
  function hold(box, { start, cancel, done } = {}) {
    const button = box.querySelector("button");
    box.dataset.names = "off";
    button.setAttribute("aria-description", "押し続けると実行します");
    box.insertAdjacentHTML(
      "afterbegin",
      '<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="38"/><circle cx="44" cy="44" r="38" pathLength="100"/></svg>',
    );
    const ring = box.querySelector("circle + circle");
    let timer = 0;
    let since = 0;
    let peek = 0;
    // 消えた円を、非表示のまま 0 に戻す（戻る様子が見えると、取り消したように見える）
    const clear = () => {
      if (!box.classList.contains("done")) return;
      ring.style.transition = "none";
      box.classList.remove("done");
      void box.offsetWidth;
      ring.style.transition = "";
    };
    const back = () => {
      clearTimeout(peek);
      peek = 0;
      box.classList.remove("go");
      cancel?.();
    };
    const release = () => {
      clearTimeout(timer);
      timer = 0;
      button.classList.remove("down");
    };
    function on() {
      if (timer || isOff(button) || button.getAttribute("aria-busy") === "true") return;
      if (peek) back();
      since = performance.now();
      start?.();
      box.classList.remove("done", "go");
      void box.offsetWidth; // 戻る途中でも、円を 0 から始める
      box.classList.add("go");
      button.classList.add("down");
      timer = setTimeout(() => {
        release();
        box.classList.remove("go");
        box.classList.add("done");
        setTimeout(clear, 512);
        clack();
        navigator.vibrate?.(24); // 端末を振動させるのは、確定して実行したときだけ
        done?.();
      }, 1024);
    }
    function off() {
      if (!timer) return;
      release();
      // 短く触れただけでも、円が 4 分の 1 進んでから戻る。押し続けると閉じることが、文字がなくても伝わる
      peek = setTimeout(back, Math.max(1, 256 - (performance.now() - since)));
    }
    button.addEventListener("pointerdown", (e) => e.button || on());
    for (const type of [...ENDS, "pointerleave", "blur"]) button.addEventListener(type, off);
    button.addEventListener("keydown", (e) => {
      if ((e.key !== " " && e.key !== "Enter") || isOff(button)) return;
      e.preventDefault();
      if (!e.repeat) on();
    });
    button.addEventListener("keyup", off);
    button.addEventListener("contextmenu", quiet);
  }

  // ── 結果を、ボタンの中に表示する ──
  // 完了の表示: 文字やアイコンが消え、チップが成功の色になってチェックを表示し、しばらくすると元に戻る（ok: false なら失敗の色と ×）
  // text はスクリーンリーダーにだけ伝える
  const marks = new WeakMap();
  function done(button, text, { ms = 1024, ok = true } = {}) {
    if (!marks.has(button)) {
      button.insertAdjacentHTML("beforeend", icon("", "ok"));
      button.classList.add("marked");
      marks.set(button, { m: magnet(setNumber(button, "--d")), timer: 0 });
    }
    const s = marks.get(button);
    button.querySelector(".ok").innerHTML = ok ? CHECK : CROSS;
    button.style.setProperty("--state", `var(--${ok ? "good" : "bad"})`);
    tell(text);
    chime(ok);
    s.m.go(1, 192, () => clack(0.6));
    clearTimeout(s.timer);
    s.timer = setTimeout(() => s.m.go(0, 192), ms);
  }
  // 進捗: 主要なボタンの色が、左から広がる。start → set(0〜1) → done か stop
  function gauge(button) {
    const label = button.querySelector(".lb");
    const name = label.textContent;
    button.insertAdjacentHTML(
      "beforeend",
      '<span class="over" aria-hidden="true"><span></span></span>',
    );
    const over = button.querySelector(".over > span");
    const percent = (el) => {
      el.innerHTML = '<span class="n n3"></span><span class="n">&nbsp;%</span>';
      return el.firstElementChild;
    };
    let parts = [];
    let leaving = false;
    const fill = magnet(setNumber(button, "--g"));
    const busy = () => button.classList.contains("busy");
    const end = () => {
      button.classList.remove("busy");
      button.removeAttribute("aria-busy");
      over.textContent = "";
      parts = [];
      leaving = false;
    };
    const set = (x) => {
      if (leaving) return;
      fill.jump(clamp(x));
      for (const el of parts) el.textContent = Math.round(clamp(x) * 100);
    };
    return {
      set,
      get busy() {
        return busy();
      },
      start(text) {
        button.classList.add("busy");
        button.setAttribute("aria-busy", "true");
        parts = [percent(label), percent(over)];
        leaving = false;
        set(0);
        tell(text);
      },
      // 中止したら、残りの色が広がって、通常のボタンに戻る
      stop() {
        if (!busy() || leaving) return;
        leaving = true;
        label.textContent = over.textContent = name;
        fill.go(1, 192, end);
      },
      done(text) {
        end();
        done(button, text);
        // 100% の文字が消えてから、元の文字に戻す
        setTimeout(() => busy() || (label.textContent = name), 256);
      },
    };
  }
  // 進捗の四角（0〜1）
  function dots(box, x) {
    if (!box.children.length) box.innerHTML = "<i></i>".repeat(20);
    [...box.children].forEach((el, i) => el.classList.toggle("f", i < Math.round(x * 20)));
  }

  // ── リング状のメニュー ──
  // 丸いくぼみを押すと、周囲にリング状のくぼみが開く。選択肢に重ねると外側に次のリングが開き、離すと確定する。
  // box は <div class="orb"></div>、items は [["ペン", ["細い", "ふつう", "太い"]], …]
  function ring(box, { items, value = [0, 0], label = "", pick }) {
    const NS = "http://www.w3.org/2000/svg";
    const N = items.length;
    const RADIUS = [38, 104, 104, 160]; // 内側のリングの内径と外径、外側のリングの内径と外径
    const GAP = 3; // チップの周囲の隙間
    const DEG = 180 / Math.PI;
    let scale = 1;

    const turn = (a) => wrap(a, 360);
    const diff = (a, b) => turn(a - b + 180) - 180;
    const point = (r, a) => [r * Math.sin(a / DEG), -r * Math.cos(a / DEG)];
    const n2 = (v) => v.toFixed(2);
    const at = (r, a) => point(r, a).map(n2).join(" ");
    const move = ([x, y]) => `translate(${n2(x)}px,${n2(y)}px)`;
    const disc = (r) => `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;
    // 角を丸めた、リングの一部。g は左右の端からの距離（px）
    function sector(r0, r1, a0, a1, q, g = 0) {
      const deg = (p, r) => (p / r) * DEG;
      const p = (r, end, more = 0) => at(r, end ? a1 - deg(g + more, r) : a0 + deg(g + more, r));
      const big = (r, z) => (a1 - a0 - 2 * deg(g + z, r) > 180 ? 1 : 0);
      const z = clamp((r0 * (a1 - a0)) / 2 / DEG - g - 0.5, 0, q); // 内側の角は、狭いほど小さくする
      return [
        `M${p(r1, 0, q)}A${r1} ${r1} 0 ${big(r1, q)} 1 ${p(r1, 1, q)}`,
        `Q${p(r1, 1)} ${p(r1 - q, 1)}L${p(r0 + z, 1)}`,
        `Q${p(r0, 1)} ${p(r0, 1, z)}A${r0} ${r0} 0 ${big(r0, z)} 0 ${p(r0, 0, z)}`,
        `Q${p(r0, 0)} ${p(r0 + z, 0)}L${p(r1 - q, 0)}Q${p(r1, 0)} ${p(r1, 0, q)}Z`,
      ].join("");
    }
    // 面の形。内側のリングから外側のリングが、つながったまま広がる（つなぎ目の角も丸める）
    // inset は端からの距離、r は外側のリングの半径、a と h は外側のリングの向きと、角度の半分
    let fan = null; // 画面の端で、内側と外側を 1 枚の扇形にするときの角度
    function outline(inset, r, a, h) {
      const rise = r - RADIUS[1];
      const [r1, r2] = [RADIUS[1] - inset, r - inset];
      if (fan) return sector(20, r2, ...fan, clamp(14 + rise, 0, 16) - inset, inset);
      if (rise < 1) return disc(r1);
      const q = Math.max(0.5, Math.min(18, rise / 2) - inset); // 先端の角
      const z = Math.min(12, rise * 0.45) + inset; // つなぎ目の角
      const p = (radius, side, more = 0) =>
        at(radius, a + side * (h - ((inset + more) / radius) * DEG));
      return [
        `M${p(r1, 1, -z)}A${r1} ${r1} 0 1 1 ${p(r1, -1, -z)}`,
        `Q${p(r1, -1)} ${p(r1 + z, -1)}L${p(r2 - q, -1)}`,
        `Q${p(r2, -1)} ${p(r2, -1, q)}A${r2} ${r2} 0 0 1 ${p(r2, 1, q)}`,
        `Q${p(r2, 1)} ${p(r2 - q, 1)}L${p(r1 + z, 1)}Q${p(r1, 1)} ${p(r1, 1, -z)}Z`,
      ].join("");
    }

    box.innerHTML = `<svg aria-hidden="true"></svg><button type="button" class="dent key hub" aria-haspopup="true" aria-expanded="false" data-names="off"><span class="lb"><small></small><b></b></span></button>`;
    const [svg, hub] = box.children;
    const draw1 = (tag, cls, parent) => {
      const e = document.createElementNS(NS, tag);
      if (cls) e.setAttribute("class", cls);
      parent.append(e);
      return e;
    };
    const hint = draw1("g", "", svg);
    for (let i = 0; i < N; i++) {
      const c = draw1("circle", "ht", hint);
      const [x, y] = point(52, (i * 360) / N);
      c.setAttribute("cx", n2(x));
      c.setAttribute("cy", n2(y));
      c.setAttribute("r", 2.5);
    }
    // 面。縁の影は、少しずつ小さくした同じ形を重ねて描く（SVG の filter は、対応しないブラウザーがあり、処理も重い）
    const base = draw1("g", "base", svg);
    const halo = [9, 5].map((width) => {
      const e = draw1("path", "hl", base);
      e.style.strokeWidth = width;
      return e;
    });
    const rim = [
      [0, 10],
      [0.5, 7.4],
      [1, 5.4],
      [1.6, 3.8],
      [2.5, 2.4],
      [4, 1.2],
      [5.5, 0.4],
      [7, 0],
    ].map(([inset, shade]) => {
      const e = draw1("path", "pl", base);
      e.style.setProperty("--e", `${shade}%`);
      return [e, inset];
    });
    const edge = draw1("path", "dv", base); // 内側と外側のリングの境目
    let drawn = "";
    function plate(r) {
      const h = V.w2 / 2;
      const key = [r, V.a2, h, fan].join();
      if (key === drawn) return;
      drawn = key;
      for (const [e, inset] of rim) e.setAttribute("d", outline(inset, r, V.a2, h));
      for (const e of halo) e.setAttribute("d", rim[0][0].getAttribute("d"));
      const [a, b] = fan || [V.a2 - h, V.a2 + h];
      const q = fan ? 4 : 9;
      const r1 = RADIUS[1];
      const big = b - a - 2 * q > 180 ? 1 : 0;
      edge.setAttribute("d", `M${at(r1, a + q)}A${r1} ${r1} 0 ${big} 1 ${at(r1, b - q)}`);
    }
    const layer = () => {
      const g = draw1("g", "", svg);
      const lines = draw1("g", "", g);
      const chip = draw1("g", "", g);
      const shapes = [5.5, 3.5, 1.5].map((width) => {
        const e = draw1("path", "ch", chip);
        e.style.strokeWidth = width;
        return e;
      });
      let angles = [];
      g.style.display = "none";
      return {
        chip,
        show(open, transform) {
          g.style.display = open > 0 ? "" : "none";
          g.style.opacity = Math.min(1, open * 2.5);
          g.setAttribute("transform", transform);
        },
        // 仕切りの細い線。チップの隣の線は、チップが近づくほど薄くする
        lines(center, half, on) {
          [...lines.children].forEach((e, i) => {
            const away = Math.abs(diff(angles[i], center)) - half;
            e.style.opacity = 1 - on * clamp(1 - away / (half * 0.5));
          });
        },
        set(dividers, r0, r1, shape) {
          for (const e of shapes) e.setAttribute("d", shape);
          angles = dividers;
          lines.replaceChildren();
          for (const a of dividers)
            draw1("path", "dv", lines).setAttribute("d", `M${at(r0 + 12, a)}L${at(r1 - 12, a)}`);
        },
      };
    };
    const outer = layer();
    const inner = layer();
    const option = () => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "op";
      b.tabIndex = -1;
      b.hidden = true;
      box.append(b);
      return b;
    };
    const inside = items.map(([text]) => {
      const b = option();
      b.textContent = text;
      return b;
    });
    const outside = Array.from({ length: Math.max(...items.map((i) => i[1].length)) }, option);

    let now = value; // 確定している値
    let s1 = -1; // 指の下にある、内側と外側の項目
    let s2 = -1;
    let sub = -1; // 外側のリングに表示している項目
    let open = false;
    let level = 1; // キーボードで、内側（1）と外側（2）のどちらを操作しているか
    let center = [0, 0];
    let angles = items.map((_, i) => (i * 360) / N);
    let seg1 = 360 / N;
    let seg2 = 40;
    let room = null; // 外側のリングを置ける角度。null なら全周
    let dwell = 0;
    let g = null;

    // 動かす値: o1・o2 = 開き具合、c1・c2 = チップの角度、a2・w2 = 外側のリングの向きと幅、h2 = 外側のチップの濃さ
    const V = { o1: 0, o2: 0, c1: 0, a2: 0, w2: 0, c2: 0, h2: 0 };
    const moving = {};
    const speeds = {};
    let raf = 0;
    const ease = (t) => 1 - (1 - t) ** 3;
    const even = (t) => t;
    const kick = () => (raf ||= requestAnimationFrame(step));
    function to(key, b, ms, f = near, then) {
      const fades = key[0] === "o" || key === "h2";
      if ((calm.matches && !fades) || !ms) {
        V[key] = b;
        speeds[key] = 0;
        delete moving[key];
        then?.();
      } else {
        const w = f === near && moving[key] ? speeds[key] || 0 : 0;
        moving[key] = { a: V[key], b, t: performance.now(), ms, f, then, w };
      }
      kick();
    }
    function step(time) {
      raf = 0;
      for (const key in moving) {
        const q = moving[key];
        const t = clamp((time - q.t) / q.ms);
        const next = lerp(q.a, q.b, q.f(t)) + q.w * q.ms * t * (1 - t) ** 2;
        speeds[key] = (next - V[key]) / 16.7;
        V[key] = next;
        if (t < 1) continue;
        speeds[key] = 0;
        delete moving[key];
        q.then?.();
      }
      draw();
      if (Object.keys(moving).length) kick();
    }
    function draw() {
      const k1 = calm.matches ? 1 : 0.42 + 0.58 * V.o1;
      const k2 = calm.matches ? 1 : lerp(RADIUS[1] / RADIUS[3], 1, V.o2);
      const o2 = Math.min(V.o1, V.o2);
      hint.style.opacity = 1 - Math.min(1, V.o1 * 3);
      base.style.display = V.o1 > 0 ? "" : "none";
      base.style.opacity = Math.min(1, V.o1 * 2.5);
      base.setAttribute("transform", `scale(${scale * k1})`);
      edge.style.opacity = V.o2;
      if (V.o1 > 0) plate(V.o2 > 0 ? RADIUS[3] * k2 : RADIUS[1]);
      inner.show(V.o1, `scale(${scale * k1})`);
      inner.lines(V.c1, seg1 / 2, 1);
      inner.chip.setAttribute("transform", `rotate(${n2(V.c1)})`);
      outer.show(o2, `scale(${scale * k1 * k2}) rotate(${n2(V.a2)})`);
      outer.lines(V.c2, seg2 / 2, V.h2);
      outer.chip.setAttribute("transform", `rotate(${n2(V.c2)})`);
      outer.chip.style.opacity = V.h2;
      inside.forEach((b, i) => {
        b.hidden = V.o1 <= 0;
        b.style.transform = move(point(73 * scale * k1, angles[i]));
        b.style.opacity = Math.max(0, V.o1 * 2 - 1);
      });
      const m = sub < 0 ? 0 : items[sub][1].length;
      outside.forEach((b, i) => {
        b.hidden = V.o2 <= 0 || i >= m;
        if (b.hidden) return;
        b.style.transform = move(point(132 * scale * k1 * k2, V.a2 + (i - (m - 1) / 2) * seg2));
        b.style.opacity = Math.max(0, o2 * 2 - 1);
      });
    }
    // 画面の端に近いときは、画面内に収まる側だけにリングを開く。置ける角度の [開始, 終了]、全周なら null
    function free(radius) {
      const ok = Array.from({ length: 72 }, (_, i) => {
        const [x, y] = point(radius * scale, i * 5);
        const [px, py] = [center[0] + x, center[1] + y];
        return px > 4 && px < innerWidth - 4 && py > 4 && py < innerHeight - 4;
      });
      if (ok.every(Boolean)) return null;
      let best = [0, 0];
      for (let i = 0; i < 72; i++) {
        let n = 0;
        while (n < 72 && ok[(i + n) % 72]) n++;
        if (n > best[1]) best = [i, n];
      }
      return [best[0] * 5, (best[0] + best[1] - 1) * 5];
    }
    const chosen = () => (s2 >= 0 ? s2 : sub === now[0] ? now[1] : -1);
    function names() {
      const [i, j] = s1 < 0 ? now : [s1, s2];
      const [small, big] = [hub.querySelector("small"), hub.querySelector("b")];
      small.textContent = j < 0 ? "" : items[i][0];
      big.textContent = j < 0 ? items[i][0] : items[i][1][j];
      inside.forEach((b, k) => b.classList.toggle("hit", k === i));
      outside.forEach((b, k) => b.classList.toggle("hit", k === chosen()));
    }
    function moveOuterChip(ms = 96) {
      const c = chosen();
      if (c < 0) {
        to("h2", 0, 64, even);
        return;
      }
      const a = (c - (items[sub][1].length - 1) / 2) * seg2;
      if (V.h2 < 0.05) {
        V.c2 = a;
        to("h2", 1, 64, even);
      } else to("c2", a, ms);
    }
    function showOuter(i) {
      clearTimeout(dwell);
      if (i < 0 || (sub === i && moving.o2?.b !== 0)) return;
      const was = sub;
      sub = i;
      const m = items[i][1].length;
      seg2 = Math.min(42, 148 / m);
      const w = m * seg2;
      let c = angles[i];
      if (room) {
        const mid = (room[0] + room[1]) / 2;
        const h = Math.max(0, (room[1] - room[0] - w - 8) / 2);
        c = mid + clamp(diff(c, mid), -h, h);
      }
      const [, , r2, r3] = RADIUS;
      // 扇形のときは、両端にも仕切りの線を引く
      const k0 = fan ? 0 : 1;
      outer.set(
        Array.from({ length: m + 1 - 2 * k0 }, (_, k) => -w / 2 + (k + k0) * seg2),
        r2,
        r3,
        sector(r2 + GAP, r3 - GAP, -seg2 / 2, seg2 / 2, 9, GAP),
      );
      to("w2", w, was < 0 ? 0 : 128);
      outside.forEach((b, j) => {
        b.textContent = items[i][1][j] || "";
        if (was >= 0) b.animate([{ opacity: 0 }, {}], { duration: 128, easing: "ease-in" });
      });
      V.h2 = 0;
      if (was < 0) V.a2 = c;
      else to("a2", V.a2 + diff(c, V.a2), 128);
      if (was < 0 || V.o2 < 1) to("o2", 1, 192, ease);
      moveOuterChip(0);
      names();
    }
    function hideOuter() {
      clearTimeout(dwell);
      if (sub < 0) return;
      to("o2", 0, 96, even, () => (sub = -1));
      s2 = -1;
    }
    function touch(i, j) {
      if (i === s1 && j === s2) return;
      s1 = i;
      s2 = j;
      if (i >= 0) tick();
      to("c1", V.c1 + diff(angles[i < 0 ? now[0] : i], V.c1), 128);
      if (sub >= 0) moveOuterChip();
      names();
    }
    function show() {
      center = middle(hub);
      scale = Math.min(1, (Math.min(center[0], innerWidth - center[0]) - 6) / 162);
      if (scale < 0.8) scale = 0.86;
      const [r0, r1] = RADIUS;
      // 端に近いときは、内側と外側を同じ角度の 1 枚の扇形にする
      room = free(RADIUS[3]);
      let f = free(r1);
      if (f && room?.[1] - room?.[0] >= 150) f = room;
      open = true;
      s1 = s2 = sub = -1;
      level = 1;
      delete moving.o2;
      V.o2 = 0;
      seg1 = f ? Math.min(360 / N, (f[1] - f[0]) / N) : 360 / N;
      const mid = f ? (f[0] + f[1]) / 2 : 0;
      angles = items.map((_, i) => (f ? mid + (i - (N - 1) / 2) * seg1 : (i * 360) / N));
      const [a0, a1] = [angles[0] - seg1 / 2, angles[N - 1] + seg1 / 2];
      fan = f && [a0, a1];
      inner.set(
        Array.from({ length: f ? N - 1 : N }, (_, k) => a0 + (k + 1) * seg1),
        r0,
        r1,
        sector(r0 + GAP + 1, r1 - GAP, -seg1 / 2, seg1 / 2, 9, GAP),
      );
      V.c1 = angles[now[0]];
      to("o1", 1, 192, ease);
      box.classList.add("open");
      hub.classList.add("down");
      hub.setAttribute("aria-expanded", "true");
      names();
    }
    function close() {
      if (!open) return;
      open = false;
      clearTimeout(dwell);
      s1 = s2 = -1;
      names();
      to("o2", 0, 96, ease, () => (sub = -1));
      to("o1", 0, 128, ease, () => box.classList.remove("open"));
      hub.classList.remove("down");
      hub.setAttribute("aria-expanded", "false");
    }
    const naming = () =>
      hub.setAttribute("aria-label", `${label}：${items[now[0]][0]}、${items[now[0]][1][now[1]]}`);
    function commit() {
      now = [s1, s2];
      close();
      naming();
      clack();
      tell(`${items[now[0]][0]}、${items[now[0]][1][now[1]]}`);
      if (!calm.matches)
        hub.firstElementChild.animate([{ scale: 0.86 }, {}], { duration: 128, easing: PUSH });
      pick?.(now);
    }
    // 指の位置から、対象の選択肢を決める
    function follow(e) {
      const [dx, dy] = [e.clientX - center[0], e.clientY - center[1]];
      const d = Math.hypot(dx, dy) / scale;
      const a = turn(Math.atan2(dx, -dy) * DEG);
      const [r0, r1] = RADIUS;
      if (d < r0 + 2) {
        touch(-1, -1);
        hideOuter();
        return;
      }
      if (d > r1 + 4 && sub >= 0) {
        const m = items[sub][1].length;
        const x = diff(a, moving.a2 ? moving.a2.b : V.a2);
        const h = (m * seg2) / 2;
        if (Math.abs(x) < h + 12) {
          touch(sub, clamp(Math.floor((x + h) / seg2), 0, m - 1));
          clearTimeout(dwell);
          return;
        }
      }
      let k = -1;
      let best = seg1 / 2 + (seg1 < 360 / N ? 18 : 0);
      angles.forEach((c, i) => {
        const x = Math.abs(diff(a, c));
        if (x > best) return;
        best = x;
        k = i;
      });
      if (k < 0) return;
      if (k !== s1 || s2 >= 0) touch(k, -1);
      // しばらく止まったら、外側のリングを開く。通り過ぎただけでは開かない
      if (k === sub) clearTimeout(dwell);
      else if (d > r1 + 4) showOuter(k);
      else if (g?.want !== k) {
        clearTimeout(dwell);
        dwell = setTimeout(() => open && s1 === k && showOuter(k), sub < 0 ? 96 : 128);
      }
      if (g) g.want = k;
    }
    hub.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, was: open };
      hub.setPointerCapture(e.pointerId);
      if (!open) show();
    });
    svg.addEventListener("pointerdown", (e) => {
      if (e.button || !open) return;
      e.preventDefault();
      g = { id: e.pointerId, moved: true };
      svg.setPointerCapture(e.pointerId);
      follow(e);
    });
    const drag = (e) => {
      if (!open) return;
      if (!g) {
        if (e.pointerType === "mouse") follow(e);
        return;
      }
      if (e.pointerId !== g.id) return;
      if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 8) return;
      g.moved = true;
      follow(e);
    };
    const drop = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const q = g;
      if (e.type === "pointercancel" || !q.moved) {
        g = null;
        if (e.type === "pointercancel" || q.was) close();
        return;
      }
      follow(e);
      g = null;
      if (s2 >= 0) commit();
      else if (s1 >= 0) showOuter(s1);
      else close();
    };
    for (const el of [hub, svg]) {
      el.addEventListener("pointermove", drag);
      for (const type of ENDS) el.addEventListener(type, drop);
      el.addEventListener("contextmenu", quiet);
    }
    document.addEventListener("pointerdown", (e) => {
      if (open && !box.contains(e.target)) close();
    });
    addEventListener("scroll", () => open && !g && close(), { passive: true });
    addEventListener("resize", close);
    hub.addEventListener("blur", close);
    // キーボード: 矢印キーで移動・Enter で外側のリングへ、もう一度押すと確定・Esc で戻る
    const say = () => tell(s2 >= 0 ? items[s1][1][s2] : items[s1][0]);
    hub.addEventListener("click", (e) => {
      if (e.detail) return;
      if (!open) {
        show();
        touch(now[0], -1);
        showOuter(now[0]);
      } else if (level === 1) {
        level = 2;
        touch(s1, s1 === now[0] ? now[1] : 0);
      } else {
        commit();
        return;
      }
      say();
    });
    hub.addEventListener("keydown", (e) => {
      if (!open) return;
      const d = NEXT[e.key];
      if (d) {
        e.preventDefault();
        if (level === 1) {
          const i = wrap(s1 + d, N);
          touch(i, -1);
          showOuter(i);
        } else touch(s1, wrap(s2 + d, items[s1][1].length));
        say();
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (level === 1) close();
        else {
          level = 1;
          touch(s1, -1);
          say();
        }
      }
    });
    names();
    naming();
    draw();
    return {
      get value() {
        return now;
      },
    };
  }

  // ── ページ全体 ──
  // 短く触れただけでも、押したことがわかるように 96ms は沈めておく
  document.addEventListener("pointerdown", (e) => {
    if (offAt(e.target)) return;
    if (e.target.closest?.("button:not(:disabled), label")) play(() => click(1700, 0.12));
    const button = e.target.closest?.("button.key:not(:disabled)");
    if (!button || e.button || button.closest(".hold, .orb")) return;
    const t = performance.now();
    button.classList.add("down");
    const up = () => {
      for (const type of ENDS) removeEventListener(type, up);
      setTimeout(() => button.classList.remove("down"), Math.max(0, 96 - (performance.now() - t)));
    };
    for (const type of ENDS) addEventListener(type, up);
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest?.("button.key:not([aria-pressed])")) clack(0.6);
  });

  // スクロールバーは、スクロール中だけ細く表示する
  const rolls = new WeakMap();
  addEventListener(
    "scroll",
    (e) => {
      const el = e.target === document ? root : e.target;
      el.classList.add("rolling");
      clearTimeout(rolls.get(el));
      rolls.set(
        el,
        setTimeout(() => el.classList.remove("rolling"), 768),
      );
    },
    { passive: true, capture: true },
  );

  // 動きを減らすかどうか。true / false / "auto"（OS の設定に合わせる。変わるたびに changed(減らすか) を呼ぶ）。現在の設定を返す
  let slowly = null;
  function still(on, changed = () => {}) {
    slowly = on === "auto" ? changed : null;
    calm.matches = on === "auto" ? slow.matches : !!on;
    root.classList.toggle("still", calm.matches);
    return calm.matches;
  }
  slow.addEventListener("change", () => {
    if (slowly) slowly(still("auto", slowly));
  });
  slowly = () => {};

  // 明暗と配色は、まとめて変える
  let lampTimer = 0;
  let toneTimer = 0;
  let shot = null; // 重ねて切り替えている途中の表示
  let dark = root.classList.contains("dim");
  let follow = null; // OS の設定に合わせている間だけ、変わったときに呼ぶ
  function turn(on) {
    if (on === dark) return;
    dark = on;
    const flip = () => root.classList.toggle("dim", on);
    root.classList.add("turning");
    clearTimeout(lampTimer);
    // 前と後の表示を重ねて切り替える（部品が多いページでも軽い）。Safari 系のブラウザーでは重くなるので、色の変数を変える
    if (
      document.startViewTransition &&
      !/Apple/.test(navigator.vendor) &&
      !calm.matches &&
      !document.hidden
    ) {
      root.classList.add("snap");
      const view = document.startViewTransition(flip);
      shot = view;
      view.ready.catch(() => {}); // 続けて押すと、前の切り替えは中止になる
      view.finished
        .catch(() => {})
        .then(() => view === shot && root.classList.remove("turning", "snap"));
      return;
    }
    flip();
    lampTimer = setTimeout(lit, 1024); // transitionend が発生しない環境のため
  }
  // 色の変化が終わるまで、部品ごとのアニメーションを止める（処理の遅い端末で、部品だけ遅れて変わるのを防ぐ）
  const lit = () => root.classList.remove("turning");
  root.addEventListener("transitionend", (e) => {
    if (e.target === root && e.propertyName === "--dark")
      requestAnimationFrame(() => requestAnimationFrame(lit));
  });
  // OS の設定。<html data-theme="dark"> のような指定があれば、そちらを優先する
  const night = matchMedia("(prefers-color-scheme: dark)");
  const wish = () => (root.dataset.theme ? root.dataset.theme === "dark" : night.matches);
  const again = () => {
    if (!follow || wish() === dark) return;
    turn(wish());
    follow(dark);
  };
  let watching = false;
  // true（ダーク）/ false（ライト）/ "auto"（OS の設定に合わせる。変わるたびに changed(ダークか) を呼ぶ）。現在の設定を返す
  function dim(on, changed = () => {}) {
    if (on === "auto" && !watching) {
      watching = true;
      night.addEventListener("change", again);
      new MutationObserver(again).observe(root, { attributeFilter: ["data-theme"] });
    }
    follow = on === "auto" ? changed : null;
    turn(on === "auto" ? wish() : !!on);
    return dark;
  }
  // "one"（1 色）/ "gray"（グレー）/ ""（部品ごとの色）
  function tone(name) {
    root.classList.add("toning");
    root.classList.remove("one", "gray");
    if (name) root.classList.add(name);
    clearTimeout(toneTimer);
    toneTimer = setTimeout(() => root.classList.remove("toning"), 224);
  }

  // ── 上の帯 ── 右端に並べる音・動き・明暗と、リンクのコピー。渡したボタンだけが動作する
  //   sound・still・dim は <label class="ico"><input class="vh" type="checkbox" role="switch" aria-label="音"><span class="dent key sq">アイコン</span></label>
  // オンは、音が鳴る・動く・ライトモード。動きと明暗の初期値は OS の設定に合わせる。変更した設定は保存し、次に開いたときも使う
  // link を押すと url() の戻り値をコピーする（現在の絞り込みや位置を含む URL を返す）。changed() は、どれかが変わったときに呼ぶ
  // box は帯の要素。下へスクロールすると隠れ、少しでも上へ戻すと表示する
  // top は「一番上へ」のボタン。画面 2 つ分より長いページで、下へスクロールしたときだけ表示する
  function bar({
    box,
    top,
    sound: ear,
    still: walk,
    dim: lamp,
    link,
    url = () => location.href,
    changed,
  }) {
    if (box || top) {
      let last = scrollY;
      // --top は、画面の上側で帯が覆っている高さ。上に固定する見出し（表など）が使う
      const hide = (on) => {
        box?.classList.toggle("away", on);
        if (box) root.style.setProperty("--top", on ? "0px" : `${box.offsetHeight + 16}px`);
      };
      const look = () => {
        const y = Math.max(0, scrollY);
        top?.classList.toggle("on", y > innerHeight / 2 && root.scrollHeight > innerHeight * 2);
        if (Math.abs(y - last) < 8 && y) return;
        hide(y > last && y > 96 && !box?.querySelector(":focus-visible"));
        last = y;
      };
      addEventListener("scroll", look, { passive: true });
      box?.addEventListener("focusin", () => hide(false));
      hide(false);
      top?.addEventListener("click", () => {
        scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
        document.activeElement?.blur();
      });
      look();
    }
    const wire = (label, name, start, set, look) => {
      if (!label) return;
      const input = label.querySelector("input");
      input.checked = start;
      const m = morph(label, look);
      input.addEventListener("change", () => {
        memory.set(name, input.checked);
        set(input.checked);
        changed?.();
      });
      return (on) => {
        input.checked = on;
        m.sync();
        changed?.();
      };
    };
    if (ear) {
      const put = (on) => (window.PlasticUI.sound = on);
      const start = memory.get("sound") ?? ear.querySelector("input").checked;
      put(start);
      wire(ear, "sound", start, put);
    }
    if (walk) {
      const saved = memory.get("move");
      let show = () => {};
      still(saved === null ? "auto" : !saved, (on) => show(!on));
      show = wire(walk, "move", !calm.matches, (on) => still(!on));
    }
    if (lamp) {
      const saved = memory.get("light");
      let show = () => {};
      dim(saved === null ? "auto" : !saved, (on) => show(!on));
      show = wire(lamp, "light", !dark, (on) => dim(!on), { value: (input) => +!input.checked });
    }
    link?.addEventListener("click", async () => {
      const ok = await write(url());
      notice.show(
        ok
          ? { words: "リンクをコピーしました", kind: "good" }
          : { words: "コピーできませんでした", kind: "bad" },
      );
    });
  }

  // HTML に書かれた部品を、まとめて初期化する。2 回呼んでも、同じ部品は 1 回だけ初期化する
  const made = new WeakMap(); // 要素 → 部品の種類ごとの API
  const SIMPLE = {
    ".groove:has(input)": groove,
    ".sw": toggle,
    ".ck:not(.whole)": check,
    ".fader": fader,
    ".bay": bay,
  };
  function init(scope = document) {
    // ボタンの文字は、押すと底と一緒に下がるように、要素で包む
    for (const b of scope.querySelectorAll("button.key"))
      if (!b.firstElementChild && b.textContent.trim())
        b.innerHTML = `<span class="lb">${b.innerHTML}</span>`;
    for (const [selector, make] of Object.entries(SIMPLE))
      for (const el of scope.querySelectorAll(selector)) of(el, make);
  }
  // 部品を取得する（まだなければ作る）。init の後で options を渡しても反映する
  function of(el, make, options) {
    if (!made.has(el)) made.set(el, new Map());
    const parts = made.get(el);
    const old = parts.get(make);
    if (!old) {
      const own = { ...options };
      const api = make(el, own);
      parts.set(make, { api, own });
      return api;
    }
    if (options) {
      Object.assign(old.own, options);
      old.api?.sync?.();
    }
    return old.api;
  }
  // フォームの reset や disabled の変更など、プログラムで値を変えた後に呼ぶ
  const sync = (scope = document) => {
    for (const el of scope.querySelectorAll(Object.keys(SIMPLE).join()))
      for (const { api } of made.get(el)?.values() ?? []) api?.sync?.();
  };

  // 外部から呼ぶ形式に変換する。同じ要素で何度呼んでも、部品は 1 つだけ作る
  const publish = (parts) =>
    Object.fromEntries(
      Object.entries(parts).map(([name, make]) => [name, (el, options) => of(el, make, options)]),
    );
  window.PlasticUI = {
    init,
    sync,
    ...publish({
      groove,
      toggle,
      check,
      fader,
      vfader,
      rail,
      wheel,
      counter,
      bay,
      ring,
      hold,
      gauge,
      morph,
      copy,
    }),
    press,
    lock,
    slip,
    done,
    dots,
    notice,
    // 動きの共通処理
    magnet,
    pull,
    grab,
    fly,
    // ページ全体
    bar,
    dim,
    still,
    tone,
    memory,
    write,
    tell,
    tick,
    clack,
    chime,
    // 部品を追加するための関数（plastic-ops.js と plastic-tools.js が使う）。auto に追加すると、init と sync がまとめて処理する
    kit: {
      auto: SIMPLE,
      publish,
      ENDS,
      NEXT,
      MORE,
      X,
      Y,
      clamp,
      wrap,
      half,
      capture,
      latch,
      note,
      setNumber,
      icon,
      glyph,
      make,
      text,
      word,
      flash,
      CHECK,
      CROSS,
      TURN,
      change,
      isOff,
      quiet,
      repeat,
      appear,
      speedo,
      stick,
      roller,
      // 音の出力先。呼び出し側の音（再生など）も、操作音と同じ経路で出力する
      audio() {
        audio();
        return { ac, out };
      },
    },
    get calm() {
      return calm.matches;
    },
    get sound() {
      return sound;
    },
    set sound(on) {
      sound = !!on;
      if (sound) audio();
    },
  };
})();
