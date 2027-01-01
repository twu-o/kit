/* Proto の、読み込み・選択・入力・操作・表示と移動の部品。plastic-ui.js の後に読み込むと、PlasticUI に追加される。
   時間のかかる処理では Promise を受け取り、処理中の状態と結果を部品の中に表示する。失敗したときは、お知らせ（notice）も短く表示する */
(() => {
  "use strict";
  if (typeof document === "undefined") return;
  const UI = window.PlasticUI;
  const { magnet, tell, tick, clack, chime, done, grab, lock, notice, kit } = UI;
  const { ENDS, MORE, X, clamp, wrap, half, setNumber, CHECK, CROSS, TURN, change, appear } = kit;
  const { isOff, stick, roller, capture, latch, icon, glyph, make, text, word, flash } = kit;

  // ── 共通の関数 ──
  const pathOf = {
    retry: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 3.5v4.5H15"/>',
    get: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
    part: '<path pathLength="1" d="M6 12h12"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    find: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    eye: '<path d="M2.5 12Q12 1.5 21.5 12 12 22.5 2.5 12z"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/><path class="lash" pathLength="1" d="M4 20L20 4"/>',
    warn: '<path d="M12 5.5v8M12 18v.1" stroke-width="3.4"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>',
    right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    both: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
  };
  const WAIT = '<span class="wait" aria-hidden="true"><i></i><i></i><i></i></span>';
  const pause = (ms) => new Promise((go) => setTimeout(go, ms));
  let ids = 0;

  // 非表示の input の値を変えて、呼び出し側に通知する。自分が発生させたイベントは own で見分ける
  function values(...inputs) {
    const state = { own: false };
    state.set = (i, value) => {
      const input = inputs[i];
      if (+input.value === value) return false;
      input.value = value;
      state.own = true;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      state.own = false;
      return true;
    };
    state.end = () => {
      state.own = true;
      for (const input of inputs) change(input);
      state.own = false;
    };
    return state;
  }

  // 数を 4 文字以内に短縮する: 999、1.2k、12k、120k、1.2M。単位があれば「1.2 kB」のように、空白と単位を付ける
  function short(n, unit = "") {
    let v = Math.abs(n);
    let i = 0;
    while (Math.round(v) >= 1000 && i < 5) {
      v /= 1000;
      i++;
    }
    const real = i && v < 9.95 ? v.toFixed(1).replace(/\.0$/, "") : String(Math.round(v));
    return `${n < 0 ? "-" : ""}${real}${unit && " "}${" kMGTP"[i].trim()}${unit}`;
  }

  // ════ 読み込み中 ════

  // ── ボタンの処理中表示 ── const w = PlasticUI.work(button); w.start("送信しています"); …; w.done("送信しました") か w.fail("送信できませんでした")
  // 処理中と、完了の表示が出ている間は、もう一度押しても受け付けない。fail はお知らせにも「再試行」を付ける
  // チップの左右の端を別々に動かす。先に動く端に、もう一方の端が引き寄せられる
  function work(button) {
    button.classList.add("work");
    button.insertAdjacentHTML("beforeend", WAIT + glyph(pathOf.retry, "retry"));
    const name = button.getAttribute("aria-label") ?? button.textContent.trim();
    const left = magnet(setNumber(button, "--left"));
    const right = magnet(setNumber(button, "--right"));
    let timer = 0;
    let side = 0;
    let on = false;
    let locked = false; // 完了の表示が出ている間も、もう一度押しても受け付けない
    let failed = null; // 失敗のお知らせ
    const hop = () => {
      if (!on) return;
      side = 1 - side;
      const [first, second] = side ? [right, left] : [left, right];
      first.go(0, 320);
      timer = setTimeout(() => {
        second.go(1, 320);
        timer = setTimeout(hop, 480);
      }, 128);
    };
    const settle = async () => {
      on = false;
      clearTimeout(timer);
      button.removeAttribute("aria-busy");
      left.go(0, 192);
      await pause(UI.calm ? 0 : 200);
    };
    button.addEventListener(
      "click",
      (e) => {
        if (!on && !locked) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true,
    );
    return {
      get busy() {
        return on || locked;
      },
      start(words) {
        if (on || locked) return;
        on = true;
        side = 0;
        failed?.close();
        failed = null;
        button.classList.add("running");
        button.setAttribute("aria-busy", "true");
        button.setAttribute("aria-label", name);
        tell(words);
        button.classList.remove("failed");
        if (UI.calm) return;
        left.go(0, 128);
        right.go(1, 256);
        timer = setTimeout(hop, 352);
      },
      // 中止したとき。元のボタンに戻すだけ
      async stop() {
        if (!on) return;
        right.go(0, 192);
        await settle();
        button.classList.remove("running");
      },
      async done(words) {
        if (!on) return;
        locked = true;
        right.go(0, 192);
        await settle();
        done(button, words);
        await pause(192); // 文字は、アイコンを表示してから元に戻す（途中で一度消えないように）
        button.classList.remove("running");
        await pause(1024);
        locked = false;
      },
      // チップが失敗の色で広がり、もう一度押せる矢印になる
      async fail(words) {
        if (!on) return;
        right.go(0, 192);
        await settle();
        button.classList.replace("running", "failed");
        button.setAttribute("aria-label", `${name}を再試行`);
        failed = notice.show({
          words,
          kind: "bad",
          label: "再試行",
          say: `${name}を再試行`,
          go: () => button.click(),
        });
      },
    };
  }

  // ── 一覧の読み込み ── <div class="skel"></div>。show([{ icon, title, note }]) で内容を表示し、loading() で読み込み中に戻す
  function skeleton(box, { rows = 3 } = {}) {
    for (let j = 0; j < rows; j++)
      box.append(
        make(
          `<div style="--j:${j}"><span class="thumb"></span><span class="words"></span><span class="bones" aria-hidden="true"><i></i><i></i></span></div>`,
        ),
      );
    let since = 0;
    return {
      loading() {
        since = performance.now();
        box.classList.add("loading");
        box.setAttribute("aria-busy", "true");
      },
      async show(items) {
        // 前の文字が消えてから、内容を入れ替える
        await pause(Math.max(0, 128 - (performance.now() - since)));
        [...box.children].forEach((row, j) => {
          const item = items[j];
          row.style.visibility = item ? "" : "hidden";
          if (!item) return;
          row.children[0].innerHTML = item.icon ?? "";
          row.children[1].replaceChildren(text("b", item.title), text("small", item.note ?? ""));
        });
        void box.offsetWidth;
        box.classList.remove("loading");
        box.removeAttribute("aria-busy");
      },
    };
  }

  // ── 画像の読み込み ── <div class="unveil"><img></div>。cover() で覆い、set(0〜1) で、上の行から順に四角を消す
  function veil(box, { cols = 12, rows = 9 } = {}) {
    const cover = make('<div class="veil" aria-hidden="true"></div>');
    cover.style.setProperty("--cols", cols);
    cover.innerHTML = "<i></i>".repeat(cols * rows);
    box.append(cover);
    const order = [...cover.children]
      .map((el, i) => [el, Math.floor(i / cols) * 1.1 + Math.random() * 4])
      .sort((a, b) => a[1] - b[1])
      .map(([el]) => el);
    return {
      cover() {
        for (const el of order) el.classList.add("c");
      },
      set(x) {
        order.forEach((el, i) => el.classList.toggle("c", i >= Math.round(x * order.length)));
      },
    };
  }

  // ── 引っ張って更新 ── <div class="dent refresh"><div class="slab">内容</div></div>。load は Promise を返す
  // 引くほど四角がそろい、3 つそろうと更新を始める。ボタンからは run() で同じ処理を実行できる
  function refresh(
    box,
    { load, says = ["更新しています", "更新しました", "更新できませんでした"] },
  ) {
    const mark = make(WAIT);
    [...mark.children].forEach((el, j) => el.style.setProperty("--j", j));
    box.prepend(mark);
    const m = magnet(setNumber(box, "--y"));
    let running = false;
    async function run() {
      if (running) return;
      running = true;
      box.classList.add("loading");
      box.setAttribute("aria-busy", "true");
      tell(says[0]);
      m.go(56, 192);
      const ok = await Promise.resolve(load()).then(
        () => true,
        () => false,
      );
      box.removeAttribute("aria-busy");
      if (ok) tell(says[1]);
      else notice.show({ words: says[2], kind: "bad", label: "再試行", go: run });
      m.go(0, 192, () => {
        clack(0.6);
        running = false;
        box.classList.remove("loading");
      });
    }
    grab(box, {
      down: () => !running,
      move(g) {
        const d = Math.max(0, g.dy);
        const hit = d > 112;
        if (hit !== !!g.hit) {
          g.hit = hit;
          m.go(hit ? 56 : 44, 128, () => hit && clack());
        } else if (hit) m.aim(56 + Math.min(12, (d - 112) * 0.08));
        else m.aim(44 * (1 - (1 - d / 112) ** 1.6));
      },
      up(g, e, cancelled) {
        if (g.hit && !cancelled) run();
        else m.go(0, 128);
      },
    });
    // 下へ引いたときだけ、ページのスクロールを止める（上へは通常どおりスクロールできる）
    let from = 0;
    let way = 0;
    box.addEventListener(
      "touchstart",
      (e) => {
        from = e.touches[0].clientY;
        way = 0;
      },
      { passive: true },
    );
    box.addEventListener(
      "touchmove",
      (e) => {
        way ||= Math.sign(e.touches[0].clientY - from);
        if (way > 0 && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
    return { run };
  }

  // ── 中断できる読み込み ── <div class="getter"><button class="dent key" aria-label="ダウンロード"></button></div>
  // 押すと start、もう一度押すと stop を呼ぶ。進むたびに set(0〜1) を呼び、1 になると完了の表示に変わる
  function getter(box, { start, stop, end } = {}) {
    const button = box.querySelector("button");
    const name = button.getAttribute("aria-label");
    box.prepend(
      make(
        '<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="38"/><circle cx="44" cy="44" r="38" pathLength="1"/></svg>',
      ),
    );
    button.innerHTML = [pathOf.get, pathOf.stop, CHECK].map((d) => icon(d)).join("");
    const m = magnet(setNumber(box, "--g"));
    const state = (now, label) => {
      box.dataset.state = now;
      button.setAttribute("aria-label", label);
    };
    state("ready", name);
    button.addEventListener("click", () => {
      if (box.dataset.state === "ready") {
        state("going", `${name}をキャンセル`);
        tell(`${name}しています`);
        start?.();
      } else if (box.dataset.state === "going") {
        state("ready", name);
        m.go(0, 192);
        tell(`${name}をキャンセルしました`);
        stop?.();
      }
    });
    return {
      set(x) {
        if (box.dataset.state !== "going") return;
        m.go(clamp(x), 224, () => {
          if (m.x < 1 || box.dataset.state !== "going") return;
          state("done", `${name}済み`);
          chime(true);
          tell(`${name}しました`);
          end?.();
        });
      },
      reset() {
        state("ready", name);
        m.jump(0);
      },
    };
  }

  // 入力欄の右端に、処理中・入力エラー・完了を示すアイコンの領域を作る
  function statusMark(field) {
    field.classList.add("status");
    field.append(
      make(
        `<span class="status-mark" aria-hidden="true">${WAIT}${glyph(pathOf.warn, "warn")}${glyph(CHECK, "ok")}</span>`,
      ),
    );
    return magnet(setNumber(field, "--d"));
  }

  // ── 下書きの保存 ── <div class="dent field"><input type="text"></div>。入力が止まると save(値) を呼ぶ
  // 保存するのは下書きだけ。本保存は、利用者が長押しのボタン（hold）で行う
  function autosave(field, { save, delay = 640 }) {
    const input = field.querySelector("input");
    const m = statusMark(field);
    let last = input.value;
    let timer = 0;
    let turn = 0; // 保存中に入力が再開されたら、前の結果は表示しない
    let failed = null;
    async function keep() {
      const mine = turn;
      const value = input.value;
      failed?.close();
      if (value === last) return;
      field.classList.remove("bad");
      field.classList.add("saving");
      try {
        await save(value);
        last = value;
      } catch {
        if (mine !== turn) return;
        field.classList.remove("saving");
        field.classList.add("bad");
        failed = notice.show({
          words: "下書きを保存できませんでした",
          kind: "bad",
          label: "再試行",
          go: keep,
          stay: true, // 自動保存なので、操作の結果とは見なさず、閉じるまで表示する
        });
        return;
      }
      if (mine !== turn) return;
      field.classList.remove("saving");
      tell("下書きを保存しました");
      await pause(96);
      if (mine !== turn) return;
      m.go(1, 192);
      timer = setTimeout(() => m.go(0, 192), 1200);
    }
    input.addEventListener("input", () => {
      clearTimeout(timer);
      turn++;
      field.classList.remove("saving", "bad");
      m.go(0, 96);
      timer = setTimeout(keep, delay);
    });
  }

  // ════ 選択 ════

  // 選択メニュー。host の中に作る。current は現在の番号（-1 なら「現在の選択」がないメニュー）
  function listbox(host, { items, label, current, pick, owner }) {
    const ROW = 48;
    const n = items.length;
    const choosing = current() >= 0;
    const id = `plastic-list-${++ids}-`;
    const list = make(
      `<div class="options" role="${choosing ? "listbox" : "menu"}"><i class="tile"></i></div>`,
    );
    list.setAttribute("aria-label", label);
    const chip = list.firstElementChild;
    const rows = items.map((words, k) => {
      const row = make(`<div role="${choosing ? "option" : "menuitem"}" id="${id}${k}"></div>`);
      row.style.setProperty("--at", k);
      row.append(text("span", words));
      if (choosing) row.insertAdjacentHTML("beforeend", glyph(CHECK));
      return row;
    });
    list.append(...rows);
    const pop = make('<div class="pop"></div>');
    pop.append(list);
    host.append(pop);

    let open = false;
    let at = 0;
    let from = 0;
    let finger = null; // ドラッグで選択中のポインター
    let scrolled = 0;
    const m = magnet((x) => {
      pop.style.setProperty("--m", x.toFixed(4));
      if (!open && x <= 0.001) pop.classList.remove("on");
    });
    const place = magnet(setNumber(list, "--i"));
    m.draw();
    const set = (name, value) => pop.style.setProperty(name, value);
    function aim(k, ms = 128) {
      if (k === at) return;
      at = k;
      chip.style.opacity = k < 0 ? 0 : 1;
      if (k < 0) return;
      if (from < 0) place.jump(k);
      else place.go(k, ms);
      from = k;
      tick();
      owner.setAttribute("aria-activedescendant", id + k);
    }
    // x・y を渡すと指の近くに、なければ現在の行がボタンの真上に来るように開く
    function show(x, y) {
      if (open) return;
      open = true;
      scrolled = scrollY;
      const now = current();
      const k = Math.max(0, now);
      const r = host.getBoundingClientRect();
      const height = n * ROW;
      at = from = now;
      chip.style.opacity = now < 0 ? 0 : 1;
      place.jump(k);
      let top = -k * ROW;
      if (x !== undefined) {
        const w = pop.offsetWidth;
        pop.style.left = `${clamp(x - w / 2, 8 - r.left, innerWidth - 8 - r.left - w)}px`;
        top = y > innerHeight * 0.55 - r.top ? y - height - 28 : y + 16;
      }
      const real = clamp(top, 8 - r.top, Math.max(8 - r.top, innerHeight - 8 - height - r.top));
      set("--y", real);
      if (x === undefined) {
        set("--from-top", k * ROW);
        set("--from-bottom", (n - 1 - k) * ROW);
        set("--from", top - real);
      } else {
        set("--from-top", top < y ? height : 0);
        set("--from-bottom", top < y ? 0 : height);
        set("--from", 0);
      }
      pop.classList.add("on");
      m.go(1, 192);
      owner.setAttribute("aria-expanded", "true");
      if (!choosing) return;
      rows.forEach((row, j) => row.setAttribute("aria-selected", j === now));
      owner.setAttribute("aria-activedescendant", id + now);
    }
    function close(k = -1) {
      if (!open) return;
      open = false;
      finger = null;
      owner.setAttribute("aria-expanded", "false");
      owner.removeAttribute("aria-activedescendant");
      if (k >= 0) {
        if (choosing) {
          // 選択した行だけを残して、ボタンの位置へ戻る
          set("--from-top", k * ROW);
          set("--from-bottom", (n - 1 - k) * ROW);
          set("--from", -k * ROW - parseFloat(pop.style.getPropertyValue("--y")));
        }
        pick(k);
        clack();
      }
      m.go(0, 160);
    }
    const hit = (e) => {
      const r = list.getBoundingClientRect();
      const k = Math.floor((e.clientY - r.top) / ROW);
      return e.clientX > r.left - 24 && e.clientX < r.right + 24 && k >= 0 && k < n ? k : -1;
    };
    pop.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      e.preventDefault(); // ボタンからフォーカスを移さない
      finger = e.pointerId;
      aim(hit(e));
    });
    addEventListener("pointermove", (e) => {
      if (!open) return;
      const over = finger === null && e.pointerType === "mouse" && pop.contains(e.target);
      if (finger === e.pointerId || over) aim(hit(e));
    });
    addEventListener("pointerup", (e) => {
      if (!open || finger !== e.pointerId) return;
      finger = null;
      const k = hit(e);
      if (k >= 0) close(k);
      else if (choosing) aim(current());
    });
    addEventListener("pointercancel", (e) => {
      if (finger === e.pointerId) finger = null;
    });
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (open && !host.contains(e.target)) close();
      },
      true,
    );
    addEventListener(
      "scroll",
      () => open && finger === null && Math.abs(scrollY - scrolled) > 16 && close(),
      { passive: true },
    );
    addEventListener("resize", () => close());
    owner.addEventListener("blur", () => close());
    return {
      show,
      close,
      aim,
      follow: (e) => (finger = e.pointerId),
      // キーボードで操作したら true
      key(e) {
        if (!open) return false;
        const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (d) aim(wrap(Math.max(at, d > 0 ? -1 : 0) + d, n));
        else if (e.key === "Home") aim(0);
        else if (e.key === "End") aim(n - 1);
        else if (e.key === "Enter" || e.key === " ") close(at);
        else if (e.key === "Escape") close();
        else {
          if (e.key === "Tab") close();
          return false;
        }
        e.preventDefault();
        return true;
      },
      get open() {
        return open;
      },
    };
  }

  // ── メニュー ── <div class="menu"></div>。押したままドラッグし、離しても確定する
  function menu(host, { items, value = 0, label = "", pick }) {
    host.append(
      make(
        `<button type="button" class="dent key" aria-haspopup="listbox" aria-expanded="false"><span class="lb"></span>${glyph(TURN)}</button>`,
      ),
    );
    const button = host.lastElementChild;
    const put = (k) => {
      value = k;
      word(button, items[k]);
      button.setAttribute("aria-label", `${label}：${items[k]}`);
    };
    button.querySelector(".lb").textContent = items[value];
    put(value);
    const list = listbox(host, {
      items,
      label,
      owner: button,
      current: () => value,
      pick(k) {
        put(k);
        pick?.(k);
      },
    });
    let openedAt = -999;
    button.addEventListener("pointerdown", (e) => {
      if (e.button || e.pointerType === "touch" || list.open) return;
      list.show();
      openedAt = performance.now();
      const move = (q) => {
        if (Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 6) return;
        off();
        list.follow(q);
      };
      const off = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", off);
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", off);
    });
    button.addEventListener("click", () => {
      if (!list.open) list.show();
      else if (performance.now() - openedAt > 400) list.close();
    });
    button.addEventListener("keydown", (e) => {
      if (list.key(e) || list.open || !/^Arrow(Up|Down)$/.test(e.key)) return;
      e.preventDefault();
      list.show();
    });
    return {
      get value() {
        return value;
      },
      set: put,
    };
  }

  // ── 押した位置に開くメニュー ── <div class="pressmenu"><button class="dent key">灯台.png</button></div>
  // 通常の押下で開く。長押しは元に戻す・削除・送信・保存だけに使い、右クリックではブラウザーのメニューを表示する
  function pressmenu(host, { items, label = "", pick }) {
    const button = host.querySelector("button");
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");
    const list = listbox(host, {
      items,
      label: label || button.textContent.trim(),
      owner: button,
      current: () => -1,
      pick: (k) => pick?.(k),
    });
    button.addEventListener("click", (e) => {
      if (list.open) return list.close();
      const r = host.getBoundingClientRect();
      if (e.detail) return list.show(e.clientX - r.left, e.clientY - r.top);
      list.show(r.width / 2, r.height / 2);
      list.aim(0);
    });
    button.addEventListener("keydown", (e) => list.key(e));
  }

  // ── 親子のチェックボックス ── <div class="checks"><label class="ck whole">…すべて</label><div class="kids"><label class="ck">…</label>…</div></div>
  function checks(box) {
    const whole = box.querySelector(".whole input");
    const face = whole.nextElementSibling;
    const labels = [...box.querySelectorAll(".kids .ck")];
    const kids = labels.map((label) => label.querySelector("input"));
    const parts = labels.map((label) => UI.check(label));
    face.innerHTML = icon(CHECK) + icon(pathOf.part);
    const chip = magnet(setNumber(face, "--p"));
    const all = magnet(setNumber(face.children[0], "--p"));
    const some = magnet(setNumber(face.children[1], "--p"));
    function sync() {
      const n = kids.filter((input) => input.checked).length;
      whole.checked = n === kids.length;
      whole.indeterminate = n > 0 && n < kids.length;
      chip.go(+(n > 0), 192);
      all.go(+whole.checked, whole.checked ? 192 : 64);
      some.go(+whole.indeterminate, whole.indeterminate ? 192 : 64);
    }
    box.addEventListener("change", (e) => {
      if (e.target !== whole) return sync();
      const on = whole.checked;
      kids.forEach((input, i) => {
        if (input.checked === on || isOff(input)) return;
        input.checked = on;
        setTimeout(() => parts[i].sync(), i * 64);
      });
      sync();
    });
    for (const m of [chip, all, some]) m.draw();
    sync();
    return { sync };
  }

  // ── アイコンの切り替え ── <label class="ico flip"><input class="vh" type="checkbox" role="switch" aria-label="お気に入り"><span class="dent key sq">アイコン</span></label>
  function flip(label) {
    const input = label.querySelector("input");
    const get = () => +(input.checked && !isOff(input)); // 無効な間は、常にオフの位置にする
    const m = magnet(setNumber(input.nextElementSibling, "--p"), get());
    const sync = () => latch(m, get());
    m.draw();
    input.addEventListener("change", sync);
    return { sync };
  }

  // 縦横に並ぶ項目の、選択した項目へ移動するチップ。返す関数に番号を渡す（on が false なら非表示）
  function runner(box, cols, k) {
    const chip = make('<i class="tile spot"></i>');
    box.classList.add("cells");
    box.style.setProperty("--cols", cols);
    box.append(chip);
    const x = magnet(setNumber(chip, "--cx"), k % cols);
    const y = magnet(setNumber(chip, "--cy"), Math.floor(k / cols));
    x.draw();
    y.draw();
    return (k, { on = true, jump } = {}) => {
      chip.classList.toggle("off", !on);
      if (!on) return;
      const [a, b] = [k % cols, Math.floor(k / cols)];
      if (jump) {
        x.jump(a);
        y.jump(b);
        return;
      }
      const d = Math.hypot(a - x.x, b - y.x);
      if (!d) return;
      const ms = d < 1.5 ? 160 : d < 3.5 ? 192 : 256;
      appear(chip);
      x.go(a, ms);
      y.go(b, ms);
      setTimeout(() => clack(), UI.calm ? 0 : ms);
    };
  }

  // ── 色 ── <div class="dent swatches" role="radiogroup" aria-label="色"></div>。items は [["赤", "#fc7e74"], …]
  function swatches(box, { items, value = 0, name = `plastic-color-${++ids}`, pick }) {
    for (const [words, color] of items) {
      const label = make('<label><input class="vh" type="radio"><i></i></label>');
      const input = label.firstElementChild;
      input.name = name;
      input.value = color;
      input.setAttribute("aria-label", words);
      label.lastElementChild.style.setProperty("--c", color);
      box.append(label);
    }
    const inputs = [...box.querySelectorAll("input")];
    inputs[value].checked = true;
    const go = runner(box, 5, value);
    const at = () => inputs.findIndex((input) => input.checked);
    box.addEventListener("change", () => {
      go(at());
      pick?.(at());
    });
    return { sync: () => go(at()) };
  }

  // ── 評価 ── <div class="dent rate"><input class="vh" type="range" min="0" max="5" value="3" aria-label="評価"></div>
  function rate(box) {
    const input = box.querySelector("input");
    const n = +input.max;
    const star = "M0-14L4.3-4.9 14.3-3.7 7 3.3 8.9 13.2 0 8.3-8.9 13.2-7 3.3-14.3-3.7-4.3-4.9z";
    const row = Array.from(
      { length: n },
      (_, i) => `<path transform="translate(${i * 51.2 + 25.6} 28)" d="${star}"/>`,
    ).join("");
    const picture = `<svg viewBox="0 0 ${n * 51.2} 56" aria-hidden="true">${row}</svg>`;
    box.insertAdjacentHTML("beforeend", picture + picture);
    const m = magnet(setNumber(box, "--v"), input.value / n);
    const out = values(input);
    m.draw();
    const sync = () => m.go(input.value / n, 160);
    input.addEventListener("input", () => {
      if (out.own) return;
      tick();
      sync();
    });
    const put = (v, ms) => {
      if (!out.set(0, v)) return;
      tick();
      m.go(v / n, ms);
    };
    // sliding は、ドラッグ中かどうか。左端を越えたら 0 にできる
    const at = (e, sliding) => {
      const r = box.getBoundingClientRect();
      const x = e.clientX - r.left - 4 - (sliding ? 8 : 0);
      return clamp(Math.ceil((x / (r.width - 8)) * n), sliding ? 0 : 1, n);
    };
    grab(box, {
      axis: "x",
      move: (g, e) => put(at(e, true), 96),
      up(g, e, cancelled) {
        if (cancelled) return;
        if (!g.moved) {
          // 値が 1 のときに 1 つ目をもう一度押すと、0 に戻る
          const v = at(e);
          put(v === 1 && +input.value === 1 ? 0 : v, 192);
        }
        clack(0.6);
        out.end();
      },
    });
    return { sync };
  }

  // ── 範囲 ── <div class="dent span"><input class="vh" type="range" aria-label="開始"><input … aria-label="終了"></div>
  // 両端をつかむと範囲の長さが、中央をつかむと範囲全体が動く。text(値) は読み上げる文言、show(開始, 終了) は変わるたびに呼ぶ
  function span(box, options = {}) {
    const [a, b] = box.querySelectorAll("input");
    const [min, max] = [+a.min, +a.max];
    const part = (v) => (v - min) / (max - min);
    box.prepend(make('<i class="tile"></i>'));
    const low = magnet(setNumber(box, "--lo"), part(a.value));
    const high = magnet(setNumber(box, "--hi"), part(b.value));
    const out = values(a, b);
    low.draw();
    high.draw();
    let last = "";
    function draw(ms) {
      const [lo, hi] = [+a.value, +b.value];
      const now = `${lo} ${hi}`;
      if (last && last !== now) tick();
      last = now;
      low.go(part(lo), ms);
      high.go(part(hi), ms);
      if (options.text) {
        a.setAttribute("aria-valuetext", options.text(lo));
        b.setAttribute("aria-valuetext", options.text(hi));
      }
      options.show?.(lo, hi);
    }
    function put(lo, hi, ms) {
      if (!(out.set(0, lo) | out.set(1, hi)) && ms === 64) return;
      draw(ms);
    }
    box.addEventListener("input", (e) => {
      if (out.own) return;
      if (e.target === a) a.value = Math.min(a.value, b.value - 1);
      else b.value = Math.max(b.value, +a.value + 1);
      draw(128);
    });
    draw(1);
    grab(box, {
      axis: "x",
      down(e) {
        const r = box.getBoundingClientRect();
        const x = e.clientX - r.left;
        const width = r.width - 90;
        const [lo, hi] = [+a.value, +b.value];
        const [left, right] = [24 + width * part(lo), 66 + width * part(hi)];
        let which = "all";
        if (x < left + 26 && x - left <= right - x) which = "lo";
        else if (x > right - 26) which = "hi";
        return { lo, hi, which, unit: width / (max - min) };
      },
      move({ dx, data: { lo, hi, which, unit } }) {
        const d = Math.round(dx / unit);
        if (which === "lo") put(clamp(lo + d, min, hi - 1), hi, 64);
        else if (which === "hi") put(lo, clamp(hi + d, lo + 1, max), 64);
        else {
          const all = clamp(d, min - lo, max - hi);
          put(lo + all, hi + all, 64);
        }
      },
      up(g, e, cancelled) {
        if (cancelled) put(g.data.lo, g.data.hi, 128);
        else if (g.moved) {
          clack(0.6);
          out.end();
        }
      },
    });
    return { sync: () => draw(192) };
  }

  // ── 日付 ── <div class="calendar"></div>。選択した日へ、色のチップが移動する。輪郭だけの日は今日。週は日曜から始まる
  function calendar(box, { value = new Date(), today = new Date(), label = "日付", pick } = {}) {
    const arrow = (name, paths) =>
      `<button type="button" class="dent key sq" aria-label="${name}">${icon(paths)}</button>`;
    box.innerHTML = `<div class="month">${arrow("前の月", pathOf.back)}<b aria-live="polite"><span class="n"></span>年<span class="n"></span>月</b>${arrow("次の月", pathOf.next)}</div>
      <div class="weekdays" aria-hidden="true">${[..."日月火水木金土"].map((d) => `<span>${d}</span>`).join("")}</div>
      <div class="dent days" role="group"></div>`;
    const [back, next] = box.querySelectorAll(".month button");
    const [yearText, monthText] = box.querySelectorAll(".month .n");
    const days = box.lastElementChild;
    days.setAttribute("aria-label", label);
    const cells = Array.from({ length: 42 }, () => {
      const cell = make('<button type="button" class="n"></button>');
      days.append(cell);
      return cell;
    });
    let year = value.getFullYear();
    let month = value.getMonth();
    let focus = value.getDate();
    const before = () => new Date(year, month, 1).getDay(); // 1 日の前に空けるマスの数
    const size = () => new Date(year, month + 1, 0).getDate();
    const same = (date, d) =>
      date.getFullYear() === year && date.getMonth() === month && date.getDate() === d;
    const go = runner(days, 7, before() + focus - 1);
    function draw(jump) {
      const skip = before();
      const count = size();
      focus = clamp(focus, 1, count);
      yearText.textContent = year;
      monthText.textContent = month + 1;
      cells.forEach((cell, i) => {
        const d = i - skip + 1;
        const real = d > 0 && d <= count;
        cell.style.visibility = real ? "" : "hidden";
        cell.textContent = real ? d : "";
        cell.tabIndex = real && d === focus ? 0 : -1;
        const now = real && same(today, d);
        cell.classList.toggle("today", now);
        if (now) cell.setAttribute("aria-current", "date");
        else cell.removeAttribute("aria-current");
        cell.setAttribute("aria-pressed", real && same(value, d));
        if (real) cell.setAttribute("aria-label", `${month + 1}月${d}日`);
      });
      const here = same(value, value.getDate());
      go(skip + value.getDate() - 1, { on: here, jump });
    }
    function show(date, jump = true) {
      year = date.getFullYear();
      month = date.getMonth();
      draw(jump);
    }
    const turn = (d) => {
      show(new Date(year, month + d, 1));
      for (const cell of cells) flash(cell);
    };
    back.addEventListener("click", () => turn(-1));
    next.addEventListener("click", () => turn(1));
    days.addEventListener("click", (e) => {
      const i = cells.indexOf(e.target.closest("button"));
      if (i < 0) return;
      focus = i - before() + 1;
      value = new Date(year, month, focus);
      draw();
      pick?.(value);
    });
    days.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!d) return;
      e.preventDefault();
      const to = new Date(year, month, focus + d);
      focus = to.getDate();
      show(to);
      cells[before() + focus - 1].focus();
    });
    draw(true);
    return {
      get value() {
        return value;
      },
      set(date) {
        value = date;
        focus = date.getDate();
        show(date, date.getFullYear() !== year || date.getMonth() !== month);
      },
    };
  }

  // ════ 入力 ════

  const cross = (label) => {
    const button = make(`<button type="button" class="clear">${glyph(CROSS)}</button>`);
    button.setAttribute("aria-label", label);
    return button;
  };
  // 欄の右端の ×。入力があるときだけ表示し、すべて消去する
  function wipe(input, then) {
    const clear = cross("入力を消去");
    const sync = () => (clear.hidden = !input.value || input.readOnly || isOff(input));
    input.addEventListener("input", sync);
    clear.addEventListener("click", () => {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
      clack(0.5);
      then?.();
    });
    sync();
    return { clear, sync };
  }

  // ── ラベル付きの入力欄 ── <div class="ask"><label for="who">名前</label><div class="dent field"><input id="who" type="text" required></div></div>
  // ラベルは、狭いと欄の上、広いと（.asks が 512px 以上）欄の左に常に表示する。required ならラベルの横に * が付く。
  // data-help を付けると、ラベルの横に ? を表示し、押すと短い説明を表示する
  function ask(box) {
    const label = box.querySelector("label");
    const input = box.querySelector("input, textarea");
    const field = box.querySelector(".field");
    if (input?.required) label.append(text("span", "*", "must"));
    box.querySelector(".must")?.setAttribute("aria-hidden", "true"); // スクリーンリーダーには、required が「必須」と伝わる
    if (box.dataset.help) help(label, box.dataset.help);
    if (!field || !input.matches('[type="text"], [type="email"], [type="url"], [type="tel"]'))
      return;
    const { clear, sync } = wipe(input);
    input.after(clear);
    return { sync };
  }
  // ラベルの横の小さな ?。押すと、近くに短い説明を表示する。外側を押すか Esc で閉じる
  function help(after, words) {
    const button = make('<button type="button" class="help" aria-expanded="false">?</button>');
    const tip = text("span", words, "help-tip float");
    tip.id = `plastic-help-${++ids}`;
    tip.setAttribute("role", "status");
    tip.hidden = true;
    button.setAttribute("aria-label", `${after.firstChild.textContent.trim()}の説明`);
    const wrap = make('<span class="help-box"></span>');
    after.after(wrap);
    wrap.append(after, button, tip);
    const show = (on) => {
      tip.hidden = !on;
      button.setAttribute("aria-expanded", on);
      if (on) flash(tip, 96);
    };
    button.addEventListener("click", () => {
      show(tip.hidden);
      clack(0.5);
    });
    document.addEventListener("pointerdown", (e) => !wrap.contains(e.target) && show(false));
    document.addEventListener("keydown", (e) => e.key === "Escape" && show(false));
  }

  // ── 検索 ── <div class="dent field"><input type="text" inputmode="search" enterkeyhint="search" aria-label="検索"></div>
  // 入力中は何も更新せず、Enter か虫めがねのボタンを押したときに find(文字列) を呼ぶ。× で消去したときは find("")
  function search(field, { find } = {}) {
    const input = field.querySelector("input");
    const go = () => {
      find?.(input.value.trim());
      input.blur(); // スマホのキーボードを閉じて、結果を見せる
    };
    input.after(wipe(input, () => find?.("")).clear);
    const button = make(
      `<button type="button" class="dent key sq" aria-label="検索">${icon(pathOf.find)}</button>`,
    );
    const row = make('<div class="search"></div>');
    field.replaceWith(row);
    row.append(field, button);
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      clack(0.6);
      go();
    });
    button.addEventListener("click", go);
  }
  // 一致した部分だけ、文字を濃くする。el の内容を words にして、q と一致する部分を <mark> で囲む（カタカナとひらがなは区別しない）
  function hit(el, words, q) {
    const plain = (s) =>
      s.toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt() - 96));
    const at = q ? plain(words).indexOf(plain(q)) : -1;
    el.replaceChildren(words);
    if (at < 0) return !q;
    el.replaceChildren(
      words.slice(0, at),
      text("mark", words.slice(at, at + q.length)),
      words.slice(at + q.length),
    );
    return true;
  }

  // 強さの目安: 長さと、使っている文字の種類の数
  const strengthOf = (v) => {
    if (!v) return 0;
    const long = (v.length >= 8) + (v.length >= 12) + (v.length >= 16);
    const mixed = (/\d/.test(v) && /\D/.test(v)) + (/[^\w]/.test(v) && v.length >= 10);
    return clamp(long + mixed, 1, 4);
  };
  // ── パスワード ── <div class="password"><div class="dent field"><input type="password"></div></div>
  // strength に空の <div class="strength"> を渡すと、強さを 4 つの四角で表示する。score(値) は 0〜4 を返す
  function password(box, options = {}) {
    const input = box.querySelector("input");
    const eye = make(
      `<label class="ico eye"><input class="vh" type="checkbox" role="switch" aria-label="文字を表示"><span class="dent key sq">${icon(pathOf.eye)}</span></label>`,
    );
    box.append(eye);
    UI.morph(eye);
    const show = eye.querySelector("input");
    show.addEventListener("change", () => (input.type = show.checked ? "text" : "password"));
    const sync = () => {
      const bars = options.strength;
      if (!bars) return;
      if (!bars.children.length) {
        bars.innerHTML = "<i></i>".repeat(4);
        bars.setAttribute("role", "img");
      }
      const k = (options.score ?? strengthOf)(input.value);
      [...bars.children].forEach((el, i) => el.classList.toggle("f", i < k));
      bars.setAttribute("aria-label", `強さ：4段階中${k}`);
    };
    input.addEventListener("input", sync);
    sync();
    return { sync };
  }

  // ── 確認コード ── <div class="dent digits"></div>。n 桁そろうと check(値) を呼ぶ（Promise で true か false）
  function digits(box, { n = 6, label = "確認コード", check, done: finish } = {}) {
    const cells = Array.from({ length: n }, () => {
      const cell = make('<b class="n"></b>');
      box.append(cell);
      return cell;
    });
    const input = make('<input type="text" inputmode="numeric" autocomplete="one-time-code">');
    input.setAttribute("aria-label", `${label}、${n}桁`);
    box.append(input);
    const m = statusMark(box);
    const go = runner(box, n, 0);
    let busy = false;
    m.draw();
    const end = () => input.setSelectionRange(n, n);
    function put() {
      if (busy) return;
      const value = half(input.value).replace(/\D/g, "").slice(0, n);
      input.value = value;
      cells.forEach((cell, i) => {
        const d = value[i] ?? "";
        if (cell.textContent === d) return;
        cell.textContent = d;
        if (d && !UI.calm) cell.animate([{ scale: 0.7, opacity: 0 }, {}], 96);
      });
      go(Math.min(n - 1, value.length));
      if (value.length === n) settle(value);
    }
    async function settle(value) {
      busy = true;
      input.readOnly = true;
      await pause(256);
      box.classList.add("saving");
      go(0, { on: false });
      tell("確認しています");
      const ok = await Promise.resolve(check?.(value) ?? true).catch(() => false);
      box.classList.remove("saving");
      if (!ok) {
        // 誤りの表示を見せてから、入力し直せるように空に戻す
        box.classList.add("bad");
        notice.show({ words: "コードが違います", kind: "bad" });
        await pause(1200);
        reset();
        return;
      }
      box.classList.add("settled");
      m.go(1, 192, () => clack());
      chime(true);
      tell("確認しました");
      finish?.(value);
    }
    async function reset() {
      m.go(0, 128);
      box.classList.remove("bad");
      input.value = "";
      for (const cell of cells) cell.textContent = "";
      await pause(160);
      box.classList.remove("settled");
      busy = false;
      input.readOnly = false;
      put();
    }
    input.addEventListener("input", put);
    // 途中を押されても、入力位置は常に末尾にする
    for (const type of ["focus", "click", "keyup"]) input.addEventListener(type, end);
    return { reset };
  }

  // ── 複数行の入力 ── <div class="dent field area"><textarea></textarea></div>（maxlength は付けない）。remain に空の <span class="remain"> を渡す
  function area(field, options = {}) {
    const input = field.querySelector("textarea");
    let m;
    const sync = () => {
      const { remain, max = 200 } = options;
      if (!remain) return;
      if (!m) {
        remain.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9" pathLength="1"/></svg><span class="n"></span>';
        remain.setAttribute("role", "img");
        m = magnet(setNumber(remain, "--v"));
      }
      const n = [...input.value].length;
      const left = max - n;
      m.go(Math.min(1, n / max), 128);
      remain.lastElementChild.textContent = left;
      remain.classList.toggle("over-max", left < 0);
      remain.setAttribute("aria-label", left < 0 ? `${-left}文字超過` : `残り${left}文字`);
    };
    input.addEventListener("input", sync);
    sync();
    return { sync };
  }

  // ── 入力エラー ── <div class="dent field"><input></div><p class="hint" role="status"></p>
  // test(値) は、エラーなら修正方法、問題がなければ "" を返す。入力後にフォーカスが外れたときだけ表示し、修正するとすぐに消える
  function validate(field, { test, hint }) {
    const input = field.querySelector("input");
    const m = statusMark(field);
    m.draw();
    if (hint) {
      hint.id ||= `plastic-hint-${++ids}`;
      input.setAttribute("aria-describedby", hint.id);
    }
    function put(leaving) {
      const why = test(input.value.trim());
      const was = field.classList.contains("bad");
      if (why && (leaving || was)) {
        if (hint) hint.textContent = why;
        hint?.classList.add("on");
        field.classList.add("bad");
        input.setAttribute("aria-invalid", "true");
        m.go(0, 64);
      } else if (!why) {
        hint?.classList.remove("on");
        field.classList.remove("bad");
        input.removeAttribute("aria-invalid");
        if (leaving || was) m.go(input.value ? 1 : 0, 192);
        if (was) clack(0.5);
      } else m.go(0, 64);
      return !why;
    }
    input.addEventListener("blur", () => put(true));
    input.addEventListener("input", () => put(false));
    // 送信前などに、フォーカスが外れていなくても確認する
    return { check: () => put(true), focus: () => input.focus() };
  }
  // 送信前にすべての欄を確認する。エラーがあれば、最初の欄へフォーカスを移して false を返す
  function verify(all) {
    const wrong = all.filter((one) => !one.check())[0];
    wrong?.focus();
    return !wrong;
  }

  // ── ファイル ── <div class="dent drop"><input type="file" accept=".png,.jpg" aria-label="ファイルを選択"></div>。押して選択するか、ドロップする
  // ファイルを画面の上にドラッグしている間は、ドロップできる場所を差し色の輪郭で囲む。accept にない種類は「読めない種類です」と伝える
  function drop(box, { pick, remove } = {}) {
    const input = box.querySelector("input");
    input.classList.add("vh");
    const label = make(`<label>${glyph(pathOf.plus)}</label>`);
    label.prepend(input);
    const file = make(
      `<div class="file">${glyph(pathOf.file)}<div><b></b><small class="n"></small></div></div>`,
    );
    const clear = cross("ファイルの選択を解除");
    file.append(clear);
    box.append(label, file);
    const m = magnet(setNumber(box, "--p"));
    m.draw();
    const takes = (one) => {
      const kinds = input.accept.split(",").flatMap((s) => s.trim().toLowerCase() || []);
      const [name, type] = [one.name.toLowerCase(), one.type.toLowerCase()];
      return (
        !kinds.length ||
        kinds.some((k) =>
          k[0] === "."
            ? name.endsWith(k)
            : k.endsWith("/*")
              ? type.startsWith(k.slice(0, -1))
              : type === k,
        )
      );
    };
    function put(one) {
      if (!one) return;
      if (!takes(one)) {
        input.value = "";
        notice.show({ words: "読めない種類です", kind: "bad" });
        return;
      }
      file.querySelector("b").textContent = one.name;
      file.querySelector("small").textContent = short(one.size, "B");
      box.classList.add("full");
      m.jump(0);
      m.go(1, 192, () => clack());
      tell(`${one.name}を選びました`);
      pick?.(one);
    }
    input.addEventListener("change", () => put(input.files[0]));
    clear.addEventListener("click", () => {
      m.go(0, 128, () => {
        box.classList.remove("full");
        input.value = "";
        input.focus({ preventScroll: true });
      });
      tell("ファイルの選択を解除しました");
      remove?.();
    });
    const carries = (e) => e.dataTransfer?.types.includes("Files");
    let depth = 0; // ドラッグが画面内にある間は 1 以上
    addEventListener("dragenter", (e) => {
      if (!carries(e)) return;
      depth++;
      box.classList.add("ready");
      box.classList.toggle("near", box.contains(e.target));
    });
    addEventListener("dragleave", (e) => {
      if (!carries(e) || --depth > 0) return;
      depth = 0;
      box.classList.remove("ready", "near");
    });
    // 領域の外にドロップしても、ブラウザーがファイルを開いてページが切り替わらないようにする
    addEventListener("dragover", (e) => carries(e) && e.preventDefault());
    addEventListener("drop", (e) => {
      if (!carries(e)) return;
      e.preventDefault();
      depth = 0;
      box.classList.remove("ready", "near");
      if (!box.contains(e.target)) return;
      input.files = e.dataTransfer.files; // フォームの送信時にも、同じファイルが送られるようにする
      put(input.files[0] ?? e.dataTransfer.files[0]);
    });
  }

  // ── タグの追加 ── <div class="dent tags"><input type="text"></div>。Enter で追加し、空の欄で Backspace を 2 回押すと末尾から削除する
  function tags(box, { value = [], max = 20, input: tellChange } = {}) {
    const input = box.querySelector("input");
    const all = [];
    const words = () => all.map((t) => t.words);
    function add(name, first) {
      const old = all.find((t) => t.words === name);
      if (old) {
        // 同じ語句は追加せず、すでにあるチップを一度沈ませて示す
        old.el.classList.add("down");
        setTimeout(() => old.el.classList.remove("down"), 256);
        return;
      }
      const el = text("span", "", "tile");
      const clear = cross(`${name}を削除`);
      const tag = { words: name, el };
      el.append(text("span", name), clear);
      clear.addEventListener("click", () => remove(tag));
      all.push(tag);
      box.insertBefore(el, input);
      if (first) return;
      if (!UI.calm) el.animate([{ scale: 1.12, opacity: 0 }, {}], 160);
      clack(0.6);
      tell(`${name}を追加しました`);
      box.scrollTop = box.scrollHeight;
      tellChange?.(words());
    }
    function remove(tag) {
      if (!all.includes(tag)) return;
      all.splice(all.indexOf(tag), 1);
      tell(`${tag.words}を削除しました`);
      clack(0.5);
      const end = () => {
        tag.el.remove();
        input.focus({ preventScroll: true });
      };
      if (UI.calm) end();
      else
        tag.el.animate([{}, { scale: 0.6, opacity: 0 }], {
          duration: 128,
          fill: "forwards",
        }).onfinish = end;
      tellChange?.(words());
    }
    const release = () => {
      for (const { el } of all) el.classList.remove("down");
    };
    for (const name of value) add(name, true);
    input.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return; // 変換中の Enter では追加しない
      if (e.key === "Enter") {
        e.preventDefault();
        const name = input.value.trim().slice(0, max);
        if (name) add(name);
        input.value = "";
      } else if ((e.key === "Backspace" || e.key === "Delete") && !input.value) {
        const last = all.at(-1);
        if (!last || e.repeat) return;
        if (last.el.classList.contains("down")) remove(last);
        else last.el.classList.add("down");
      } else release();
    });
    input.addEventListener("blur", release);
    box.addEventListener("click", (e) => e.target === box && input.focus());
    return {
      get value() {
        return words();
      },
    };
  }

  // ════ 操作 ════

  // ── 並べ替え ── <ul class="dent sort"><li><button class="handle" aria-label="海の写真を移動">アイコン</button>海の写真</li>…</ul>
  // ドラッグ中に通り過ぎた行は、空いた位置へ寄る。右の「上へ」「下へ」ボタンでも動かせる。move(並び) に、元の番号の配列を渡す
  function sort(box, options = {}) {
    const PITCH = 54;
    const rows = [...box.children];
    const n = rows.length;
    const order = rows.map((_, i) => i);
    const places = rows.map((row, i) => magnet(setNumber(row, "--i"), i));
    box.style.setProperty("--n", n);
    for (const m of places) m.draw();
    const line = make('<li class="sort-line" aria-hidden="true"></li>');
    const put = magnet(setNumber(line, "--i"));
    box.append(line);
    const names = rows.map((row) => row.textContent.trim());
    const say = (i) => tell(`${names[i]}、${n}件中${order.indexOf(i) + 1}番目`);
    const steps = rows.map((row, i) =>
      [
        ["上へ", pathOf.up, -1],
        ["下へ", pathOf.down, 1],
      ].map(([name, paths, d]) => {
        const button = make(`<button type="button" class="nudge">${glyph(paths)}</button>`);
        button.setAttribute("aria-label", `${names[i]}を${name}`);
        button.dataset.name = name;
        button.addEventListener("click", () => step(i, d));
        row.append(button);
        return button;
      }),
    );
    function mark() {
      steps.forEach(([up, down], i) => {
        lock(up, order[0] === i && "先頭の項目です");
        lock(down, order[n - 1] === i && "最後の項目です");
      });
    }
    function step(i, d) {
      const k = order.indexOf(i) + d;
      if (k < 0 || k >= n) return;
      place(i, k);
      places[i].go(k, 160, () => clack());
      say(i);
      mark();
      options.move?.([...order]);
    }
    function place(i, k) {
      const from = order.indexOf(i);
      if (from === k) return false;
      order.splice(from, 1);
      order.splice(k, 0, i);
      order.forEach((j, at) => j !== i && places[j].go(at, 160));
      return true;
    }
    rows.forEach((row, i) => {
      const handle = row.querySelector(".handle");
      const m = places[i];
      const drop = (ms, loud) => {
        line.classList.remove("on");
        m.go(order.indexOf(i), ms, () => {
          row.classList.remove("lifted");
          if (loud) clack();
        });
      };
      grab(handle, {
        down() {
          row.classList.add("lifted");
          return { from: m.x, order: order.join() };
        },
        move(g) {
          const f = clamp(g.data.from + g.dy / PITCH, -0.15, n - 0.85);
          const k = clamp(Math.round(f), 0, n - 1);
          if (g.first) put.jump(k);
          line.classList.add("on");
          if (place(i, k)) {
            tick();
            put.go(k, 128);
          }
          m.aim(f);
        },
        up(g) {
          drop(128, Math.abs(m.x - order.indexOf(i)) > 0.02);
          if (!g.moved) return;
          say(i);
          mark();
          if (g.data.order !== order.join()) options.move?.([...order]);
        },
      });
      handle.addEventListener("keydown", (e) => {
        const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!d) return;
        e.preventDefault();
        step(i, d);
      });
    });
    mark();
    return {
      get order() {
        return [...order];
      },
    };
  }

  // ── スワイプできる行 ── <div class="dent swipe"><button class="fix" aria-label="固定">アイコン</button><button class="bin" aria-label="削除">アイコン</button><div class="line">海の写真</div></div>
  // 左にずらすと削除、右にずらすと固定のボタンを表示する。左へ大きくスワイプするか、削除ボタンを長押しすると remove を呼ぶ
  // back() で元に戻す。元に戻すボタンも、画面の決まった場所に置く
  function swipe(box, { fix, remove } = {}) {
    const W = 76;
    const line = box.querySelector(".line");
    const [pin, bin] = [box.querySelector(".fix"), box.querySelector(".bin")];
    let at = 0; // -1 = 削除を表示中、1 = 固定を表示中
    let fixed = false;
    let gone = false;
    const m = magnet((x) => {
      box.style.setProperty("--x", x.toFixed(1));
      pin.style.pointerEvents = x > 1 ? "" : "none";
      bin.style.pointerEvents = x < -1 ? "" : "none";
    });
    const mark = magnet(setNumber(line, "--p"));
    const far = magnet(setNumber(box, "--far"));
    m.draw();
    const rest = (k, ms = 160) => {
      at = k;
      m.go(k * W, ms, () => clack(0.6));
    };
    const toggle = () => {
      fixed = !fixed;
      pin.setAttribute("aria-label", fixed ? "固定を解除" : "固定");
      mark.go(+fixed, 192);
      tell(fixed ? "固定しました" : "固定を解除しました");
      fix?.(fixed);
      rest(0);
    };
    const erase = () => {
      if (gone) return;
      gone = true;
      at = 0;
      far.go(1, 96);
      tell("削除しました");
      m.go(-box.offsetWidth - 8, 224, () => {
        clack();
        setTimeout(() => {
          box.classList.add("empty");
          remove?.();
        }, 192);
      });
    };
    grab(line, {
      axis: "x",
      down: () => (gone ? false : { from: m.x }),
      move(g) {
        const w = box.offsetWidth;
        const f = g.data.from + g.dx;
        const over = f < -w * 0.55; // この位置を超えると、離すだけで削除する
        const crossed = over !== !!g.over;
        if (crossed) {
          g.over = over;
          tick();
          far.go(+over, 128);
        }
        const a = Math.abs(f);
        const slow = a < W ? W * (a / W) ** 1.25 : W + (a - W) * (f > 0 ? 0.25 : 0.5);
        m.aim(clamp(over ? f : Math.sign(f) * slow, -w, W + 24));
      },
      up(g, e, cancelled) {
        if (!g.moved) {
          if (at) rest(0);
          return;
        }
        far.go(0, 96);
        if (cancelled) rest(at);
        else if (g.over || (g.vx < -1.1 && m.x < -W)) erase();
        else if (m.x < -W * 0.5 || (g.vx < -0.5 && m.x < 0)) rest(-1);
        else if (m.x > W * 0.6) toggle();
        else rest(0);
      },
    });
    pin.addEventListener("click", toggle);
    // 削除は長押し。色が左へ広がり、端まで届くと削除する。途中で離すと元に戻る
    const press = () => {
      if (gone || at !== -1) return;
      const from = m.x;
      const to = -box.offsetWidth;
      m.play({
        b: to,
        ms: 1024,
        f: (t) => from + ((to - from) * t) / 1024,
        done() {
          navigator.vibrate?.(24);
          erase();
        },
      });
      pressing = true;
    };
    const release = () => {
      if (!pressing) return;
      pressing = false;
      if (!gone) rest(-1);
    };
    let pressing = false;
    bin.setAttribute("aria-description", "押し続けると実行します");
    bin.addEventListener("pointerdown", (e) => e.button || press());
    for (const type of [...ENDS, "pointerleave", "blur", "keyup"])
      bin.addEventListener(type, release);
    bin.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (!e.repeat) press();
    });
    bin.addEventListener("contextmenu", kit.quiet);
    // キーボードでフォーカスしたときは、そのボタンが見えるまで開く
    for (const [button, k] of [
      [pin, 1],
      [bin, -1],
    ]) {
      button.addEventListener("focus", () => button.matches(":focus-visible") && rest(k));
      button.addEventListener("blur", () => !gone && at && rest(0));
    }
    document.addEventListener("pointerdown", (e) => at && !box.contains(e.target) && rest(0));
    return {
      back() {
        far.jump(0);
        m.jump(0);
        box.classList.remove("empty");
        flash(line, 256);
        gone = false;
      },
    };
  }

  // ── スライドして決定 ── <div class="dent slide"><span>注文</span></div>。端まで動かして離したときだけ done を呼ぶ
  function slide(box, { done: finish } = {}) {
    const name = box.textContent.trim();
    const KNOB = 70;
    box.append(
      make(`<b>${glyph(pathOf.right)}${glyph(CHECK, "ok")}</b>`),
      make('<input class="vh" type="range" min="0" max="4" value="0">'),
    );
    const input = box.lastElementChild;
    input.setAttribute("aria-label", `${name}。右端まで動かすと確定します`);
    const m = magnet(setNumber(box, "--v"));
    const mark = magnet(setNumber(box, "--d"));
    let on = false;
    new ResizeObserver(() => box.style.setProperty("--w", box.offsetWidth)).observe(box);
    m.draw();
    mark.draw();
    const settle = () => {
      if (on) return;
      on = true;
      m.go(1, 128, () => {
        clack();
        mark.go(1, 192);
        finish?.();
      });
    };
    grab(box, {
      axis: "x",
      down(e) {
        if (on) return false;
        const r = box.getBoundingClientRect();
        const width = r.width - KNOB;
        const x = e.clientX - r.left - 3 - m.x * width;
        if (x >= -8 && x <= 76) return { width, from: m.x };
        m.lean(0.04); // つまみの外を押すと、つまみを少しだけ動かして、つかむ位置を示す
        return {};
      },
      move(g) {
        if (!g.data.width) return;
        const f = clamp(g.data.from + g.dx / g.data.width);
        const end = f > 0.9;
        if (end !== !!g.end) {
          g.end = end;
          if (end) m.go(1, 96, () => clack(0.6));
        }
        if (!end) m.aim(f < 0.12 ? f * 0.5 : 0.06 + (f - 0.12) * 1.08);
      },
      up(g, e, cancelled) {
        if (g.end && !cancelled) settle();
        else m.go(0, 192, () => g.moved && clack(0.5));
      },
    });
    input.addEventListener("input", () => {
      if (on) input.value = 4;
      else if (+input.value === 4) settle();
      else m.go(input.value / 4, 128);
    });
    input.addEventListener("blur", () => {
      if (on) return;
      input.value = 0;
      m.go(0, 192);
    });
    return {
      reset() {
        mark.go(0, 128);
        m.go(0, 256, () => {
          on = false;
          input.value = 0;
          clack(0.5);
        });
      },
    };
  }

  // ── 回転式のつまみ ── <div class="knob" aria-label="音量"></div>。回すと、目盛りごとに止まる。中央の数字は回らず、押すと入力できる
  function knob(box, { min = 0, max = 10, value = min, input } = {}) {
    const n = max - min;
    const dots = Array.from({ length: n + 1 }, (_, i) => {
      const a = (((i / n) * 270 - 135) * Math.PI) / 180;
      return `<circle cx="${(80 + 72 * Math.sin(a)).toFixed(1)}" cy="${(80 - 72 * Math.cos(a)).toFixed(1)}" r="3"/>`;
    });
    box.innerHTML = `<svg viewBox="0 0 160 160" aria-hidden="true">${dots.join("")}</svg><div class="dent"><i class="needle"></i><input class="n" type="text" inputmode="numeric" autocomplete="off" tabindex="-1"></div>`;
    box.tabIndex = 0;
    box.setAttribute("role", "slider");
    box.setAttribute("aria-valuemin", min);
    box.setAttribute("aria-valuemax", max);
    const marks = [...box.querySelectorAll("circle")];
    const number = box.querySelector("input");
    number.setAttribute("aria-label", `${box.getAttribute("aria-label") ?? ""}の数`);
    number.style.width = `${Math.max(String(min).length, String(max).length) + 0.6}ch`;
    const m = magnet(setNumber(box, "--v"), (value - min) / n);
    m.draw();
    const draw = () => {
      number.value = value;
      box.setAttribute("aria-valuenow", value);
      marks.forEach((dot, i) => dot.classList.toggle("f", i <= value - min));
    };
    draw();
    function set(v, ms) {
      v = clamp(v, min, max);
      if (v === value) return false;
      value = v;
      draw();
      m.go((v - min) / n, ms, () => clack(0.5));
      input?.(v);
      return true;
    }
    const angle = (e) => {
      const r = box.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      return (Math.atan2(x, -y) * 180) / Math.PI;
    };
    const typing = () => document.activeElement === number;
    // 中央の数字。押すと入力できる。Enter を押すか、フォーカスが外れると反映する
    const take = () => {
      const v = parseInt(half(number.value), 10);
      if (Number.isNaN(v) || !set(v, 192)) number.value = value;
    };
    number.addEventListener("mousedown", (e) => typing() || e.preventDefault());
    number.addEventListener("focus", () => number.select());
    number.addEventListener("blur", take);
    number.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.isComposing || (e.key !== "Enter" && e.key !== "Escape")) return;
      if (e.key === "Escape") number.value = value;
      box.focus();
    });
    grab(box, {
      down: (e) => (typing() && e.target === number ? false : { last: angle(e), f: value }),
      move({ data }, e) {
        const a = angle(e);
        const turned = ((a - data.last + 540) % 360) - 180;
        data.last = a;
        data.f = clamp(data.f + (turned / 270) * n, min - 0.4, max + 0.4);
        const k = clamp(Math.round(data.f), min, max);
        if (set(k, 96)) tick();
        else if (!m.busy) m.aim((clamp(stick(data.f, k), min, max) - min) / n);
      },
      up(g, e) {
        if (!g.moved && e.target === number) return number.focus();
        m.go((value - min) / n, 96, () => g.moved && clack(0.5));
      },
    });
    box.addEventListener("keydown", (e) => {
      if (/^[\d-]$/.test(e.key) && !e.ctrlKey && !e.metaKey) return number.focus(); // 入力を始めたら、数字の欄へフォーカスを移す
      const d = { ...MORE, PageUp: 3, PageDown: -3, Home: -n, End: n }[e.key];
      if (!d) return;
      e.preventDefault();
      set(value + d, 128);
    });
    // フォーカス中だけ、ホイールで動かす（ページのスクロール中に値が変わらないように）
    box.addEventListener(
      "wheel",
      (e) => {
        if (document.activeElement !== box) return;
        e.preventDefault();
        if (set(value - Math.sign(e.deltaY), 96)) tick();
      },
      { passive: false },
    );
    return {
      get value() {
        return value;
      },
      set: (v) => set(v, 192),
    };
  }

  // ── 2 軸の入力 ── <div class="dent plane"><input class="vh" type="range" aria-label="横"><input … aria-label="縦"></div>
  // 中央の線に近づくと吸い付く。show(横, 縦) は変わるたびに呼ぶ
  function plane(box, options = {}) {
    const inputs = [...box.querySelectorAll("input")];
    const ranges = inputs.map((input) => {
      const [min, max] = [+input.min, +input.max];
      return { min, max, mid: (min + max) / 2, size: max - min };
    });
    box.prepend(make('<i class="tile"></i>'));
    const part = (i) => (inputs[i].value - ranges[i].min) / ranges[i].size;
    const ms = [magnet(setNumber(box, "--x"), part(0)), magnet(setNumber(box, "--y"), part(1))];
    const out = values(...inputs);
    const show = () => options.show?.(+inputs[0].value, +inputs[1].value);
    for (const m of ms) m.draw();
    show();
    function put(point, dragging) {
      point.forEach((v, i) => {
        const { min, max, mid, size } = ranges[i];
        const was = +inputs[i].value === mid;
        const now = Math.abs(v - mid) <= size * 0.05;
        out.set(i, now ? mid : clamp(Math.round(v), min, max));
        if (now && !was) clack(0.6);
        if (!dragging) ms[i].go(part(i), 192);
        else if (now !== was || (ms[i].busy && now)) ms[i].go(part(i), 96);
        else ms[i].aim(part(i));
      });
      show();
    }
    const now = () => inputs.map((input) => +input.value);
    box.addEventListener("input", () => out.own || put(now()));
    grab(box, {
      down(e) {
        const r = box.getBoundingClientRect();
        const room = [r.width - 54, r.height - 54];
        const at = [e.clientX - r.left - 27, e.clientY - r.top - 27];
        const units = room.map((px, i) => ranges[i].size / px);
        // チップの上をつかんだら、そのまま動かす。外を押したら、その位置へ移動する
        const held = at.every((px, i) => Math.abs(px - part(i) * room[i]) < 28);
        const from = held ? now() : at.map((px, i) => ranges[i].min + px * units[i]);
        if (!held) put(from);
        return { from, units };
      },
      move: ({ dx, dy, data: { from, units } }) =>
        put([from[0] + dx * units[0], from[1] + dy * units[1]], true),
      up(g) {
        if (!g.moved) clack(0.5);
        out.end();
      },
    });
    return { sync: () => put(now()) };
  }

  // ── 比較 ── <div class="compare"><img><img><input class="vh" type="range" min="0" max="100" value="50" aria-label="境目の位置"></div>
  function compare(box) {
    const input = box.querySelector("input");
    input.before(make(`<i class="edge"><b class="tile">${glyph(pathOf.both)}</b></i>`));
    const m = magnet(setNumber(box, "--v"), input.value / 100);
    m.draw();
    function put(v, ms) {
      v = clamp(v, 0, 100);
      const was = +input.value === 50;
      const middle = Math.abs(v - 50) < 4; // 中央に吸い付く
      if (middle) v = 50;
      if (middle !== was) ms ||= 96;
      if (middle && !was) clack(0.6);
      input.value = v;
      if (ms) m.go(v / 100, ms);
      else if (!m.busy) m.aim(v / 100);
    }
    const sync = () => m.go(input.value / 100, 128);
    input.addEventListener("input", sync);
    grab(box, {
      axis: "x",
      down(e) {
        const r = box.getBoundingClientRect();
        const at = ((e.clientX - r.left) / r.width) * 100;
        const held = (Math.abs(at - input.value) * r.width) / 100 < 32;
        return { at, unit: 100 / r.width, held, from: held ? +input.value : at };
      },
      move(g) {
        const { from, unit, held } = g.data;
        put(from + g.dx * unit, g.first && !held ? 160 : 0);
      },
      up(g, e, cancelled) {
        if (!g.moved && !cancelled) put(g.data.at, 192);
        else m.go(input.value / 100, 96);
      },
    });
    return { sync };
  }

  // ── 穴へのはめ込み ── <div class="holes"></div>。items は [["丸", アイコン], …]、holes は穴の要素の配列。押すだけでも出し入れできる
  function holes(box, { items, holes: order = items.map((_, i) => i), done: finish }) {
    const PITCH = 80;
    box.style.width = `${items.length * PITCH - 16}px`;
    for (const i of order)
      box.append(make(`<span class="dent" aria-hidden="true">${icon(items[i][1])}</span>`));
    const pieces = items.map(([name, picture], i) => {
      const el = make(
        `<button type="button" class="tile" aria-pressed="false">${icon(picture)}</button>`,
      );
      el.setAttribute("aria-label", `${name}をはめる`);
      box.append(el);
      const home = [i * PITCH, 0];
      const slot = [order.indexOf(i) * PITCH, -84];
      const x = magnet(setNumber(el, "--x"), home[0]);
      const y = magnet(setNumber(el, "--y"), home[1]);
      const piece = { in: false, set };
      x.draw();
      y.draw();
      const go = (to, ms, then) => {
        x.go(to[0], ms);
        y.go(to[1], ms);
        setTimeout(then, UI.calm ? 0 : ms);
      };
      function set(on, ms = 224) {
        const changed = piece.in !== on;
        piece.in = on;
        el.setAttribute("aria-pressed", on);
        go(on ? slot : home, ms, () => {
          clack(on ? 1 : 0.6);
          if (changed && on && pieces.every((p) => p.in)) finish?.();
        });
      }
      grab(el, {
        down() {
          el.classList.add("lifted");
          return { x: x.x, y: y.x };
        },
        move(g) {
          const [a, b] = [g.data.x + g.dx, g.data.y + g.dy];
          const d = Math.hypot(a - slot[0], b - slot[1]);
          if (!g.hit && d < 40) {
            // 指から離れて、吸い込まれる
            g.hit = true;
            go(slot, 128, () => g.hit && clack());
          } else if (g.hit && d > 56) {
            g.hit = false;
            go([a, b], 96, () => {});
          } else if (!g.hit) {
            x.aim(a);
            y.aim(b);
          }
        },
        up(g, e, cancelled) {
          setTimeout(() => el.classList.remove("lifted"), 256);
          if (g.moved) set(!!g.hit && !cancelled, g.hit && !cancelled ? 64 : 224);
        },
      });
      el.addEventListener("click", () => set(!piece.in));
      return piece;
    });
    return {
      reset: () => pieces.forEach((piece, j) => setTimeout(() => piece.set(false), j * 96)),
    };
  }

  // ── 拡大 ── <div class="zoom"><img></div>。ピンチ操作か、ダブルタップで拡大する。plus・minus にはボタンを渡す
  function zoom(box, { max = 4, plus, minus } = {}) {
    const picture = box.firstElementChild;
    const fingers = new Map();
    let now = [1, 0, 0]; // 大きさ・横・縦
    let way = [now, now];
    let base = null;
    let down = null;
    let last = { t: 0, x: 0, y: 0 };
    const width = () => box.offsetWidth;
    const height = () => box.offsetHeight;
    const draw = () =>
      (picture.style.transform = `translate(${now[1].toFixed(1)}px, ${now[2].toFixed(1)}px) scale(${now[0].toFixed(3)})`);
    const m = magnet((t) => {
      now = way[0].map((a, i) => a + (way[1][i] - a) * t);
      draw();
    });
    const mark = () => {
      const s = way[1][0];
      box.classList.toggle("in", s > 1.01);
      if (minus) lock(minus, s <= 1.01 && "これより小さくできません");
      if (plus) lock(plus, s >= max - 0.01 && "これより大きくできません");
    };
    function to(s, x, y, ms = 224) {
      s = clamp(s, 1, max);
      const goal = [s, clamp(x, width() * (1 - s), 0), clamp(y, height() * (1 - s), 0)];
      const far = goal.some((v, i) => Math.abs(v - now[i]) > (i ? 2 : 0.01));
      way = [now, goal];
      m.jump(0);
      m.go(1, ms, () => far && clack(0.6));
      mark();
    }
    // 枠内の点 (x, y) の位置を保ったまま、大きさを変える
    const at = (s, x, y) => {
      s = clamp(s, 1, max);
      const k = s / now[0];
      to(s, x - (x - now[1]) * k, y - (y - now[2]) * k);
    };
    const center = () => {
      const r = box.getBoundingClientRect();
      const p = [...fingers.values()];
      const mid = (i) => p.reduce((sum, q) => sum + q[i], 0) / p.length;
      const gap = p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0;
      return { x: mid(0) - r.left, y: mid(1) - r.top, gap };
    };
    // 端を越えると動きが重くなり、離すと戻る
    const soft = (v, a, b) => (v < a ? a - (a - v) * 0.35 : v > b ? b + (v - b) * 0.35 : v);
    const start = () => {
      m.stop();
      base = { now, ...center() };
    };
    box.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      down = fingers.size === 1 ? [e.clientX, e.clientY] : null;
      if (now[0] <= 1.01 && fingers.size === 1) return;
      capture(box, e.pointerId);
      start();
    });
    box.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) down = null;
      if (!base) return;
      const c = center();
      const s = base.gap && c.gap ? soft((base.now[0] * c.gap) / base.gap, 1, max) : base.now[0];
      const k = s / base.now[0];
      now = [
        s,
        soft(c.x - (base.x - base.now[1]) * k, Math.min(0, width() * (1 - s)), 0),
        soft(c.y - (base.y - base.now[2]) * k, Math.min(0, height() * (1 - s)), 0),
      ];
      draw();
    });
    for (const type of ENDS)
      addEventListener(type, (e) => {
        if (!fingers.delete(e.pointerId)) return;
        if (fingers.size && base) return start();
        base = null;
        const r = box.getBoundingClientRect();
        const [x, y] = [e.clientX - r.left, e.clientY - r.top];
        if (type === "pointerup" && down) {
          const t = performance.now();
          if (t - last.t < 320 && Math.hypot(x - last.x, y - last.y) < 32) {
            last.t = 0;
            at(now[0] > 1.01 ? 1 : 2.5, x, y);
            return;
          }
          last = { t, x, y };
        }
        to(...now, 160);
      });
    plus?.addEventListener("click", () => at(now[0] * 1.6, width() / 2, height() / 2));
    minus?.addEventListener("click", () => {
      const s = now[0] / 1.6;
      at(s < 1.1 ? 1 : s, width() / 2, height() / 2);
    });
    mark();
    return { to: at };
  }

  // ════ 表示と移動 ════

  // ── ダイアログ・ボトムシート ── <dialog class="board dialog">（画面の下から開くものは sheet も付ける）
  // from のボタンの位置から開き、そこへ閉じる。右上の閉じるボタンは自動で付き、外側を押すか Esc でも閉じる。close(閉じた後に呼ぶ関数)
  function dialog(el, { from, ms = 224 } = {}) {
    const m = magnet(setNumber(el, "--m"));
    const sheet = el.classList.contains("sheet");
    let shut = true;
    m.draw();
    if (!sheet) {
      const button = cross("閉じる");
      button.addEventListener("click", () => close());
      el.append(button);
    }
    function open() {
      if (el.open) return;
      shut = false;
      el.showModal();
      if (!sheet && from) {
        const r = from.getBoundingClientRect();
        el.style.setProperty("--fx", r.left + r.width / 2 - innerWidth / 2);
        el.style.setProperty("--fy", r.top + r.height / 2 - innerHeight / 2);
      }
      m.jump(0);
      m.go(1, sheet ? 256 : ms, () => clack(0.6));
    }
    function close(then) {
      if (!el.open || shut) return;
      shut = true;
      m.go(0, 192, () => {
        el.close();
        clack(0.4);
        then?.();
      });
    }
    from?.setAttribute("aria-haspopup", "dialog");
    from?.addEventListener("click", open);
    el.addEventListener("cancel", (e) => {
      if (e.target !== el) return;
      e.preventDefault();
      close();
    });
    // Esc を続けて押すと、ブラウザーがアニメーションを待たずに閉じることがある
    el.addEventListener("close", () => {
      shut = true;
      m.jump(0);
    });
    const outside = (e) => {
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    el.addEventListener("pointerdown", (e) => e.target === el && outside(e) && close());
    if (sheet) {
      el.querySelector(".pullbar")?.addEventListener("click", () => close());
      grab(el, {
        down: (e) => (shut || outside(e) ? false : { height: el.offsetHeight }),
        move({ dy, data: { height } }) {
          m.aim(1 - (dy > 0 ? dy : Math.max(-12, dy * 0.1)) / height);
        },
        up(g, e, cancelled) {
          if (!g.moved) return;
          const far = g.vy > 0.5 || (g.dy > g.data.height * 0.4 && g.vy > -0.2);
          if (far && !cancelled) close();
          else m.go(1, 160, () => clack(0.5));
        },
      });
    }
    return { open, close };
  }

  // ── キーボードショートカット ── list は { key: "z", name: "元に戻す", run } の配列。Ctrl（Mac は ⌘）と組み合わせて押すと動作する
  // Ctrl+/ で一覧のダイアログが開く。入力欄の中では、ブラウザーの動作を優先する（own: false のショートカットは、欄の中でも動作する）
  function keys(list) {
    const sign = /Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl+";
    const el = make(
      `<dialog class="board dialog keys" aria-label="キーボードショートカット"><h3>キーボードショートカット</h3><dl></dl></dialog>`,
    );
    for (const { key, name } of [...list, { key: "/", name: "この一覧" }])
      el.querySelector("dl").append(
        text("dt", name),
        text("dd", `${sign}${key.toUpperCase()}`, "n"),
      );
    document.body.append(el);
    const box = dialog(el);
    document.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.defaultPrevented) return;
      const found = list.find(({ key }) => key === e.key.toLowerCase());
      if (e.key === "/") el.open ? box.close() : box.open();
      else if (!found) return;
      else if (found.own !== false && e.target.closest?.("input, textarea, [contenteditable]"))
        return;
      else found.run();
      e.preventDefault();
    });
  }

  // ── ページ送り ── <div class="pages"><img><img>…</div><div class="dent pager"></div>。スワイプ・点の押下・左右の矢印キーで切り替える
  // prev・next には、左右の矢印のボタンを渡す
  function pages(box, { pager, at = 0, pick, prev, next } = {}) {
    const all = [...box.children];
    const n = all.length;
    let now = -1;
    const buttons = all.map((_, i) => {
      const button = make('<button type="button"><i></i></button>');
      button.setAttribute("aria-label", `${i + 1}枚目`);
      button.addEventListener("click", () => R.go(i, 224));
      pager?.append(button);
      return button;
    });
    const chip = make('<i class="tile spot"></i>');
    pager?.classList.add("cells");
    pager?.style.setProperty("--cols", n);
    pager?.append(chip);
    const size = () => box.offsetWidth;
    const R = roller(box, {
      coord: X,
      size,
      min: 0,
      max: n - 1,
      x: at,
      tap: () => 0,
      draw(x) {
        all.forEach((el, i) => {
          const o = i - x;
          el.style.visibility = Math.abs(o) < 1 ? "" : "hidden";
          el.style.transform = `translateX(${(o * size()).toFixed(1)}px)`;
        });
        chip.style.setProperty("--cx", clamp(x, 0, n - 1).toFixed(4));
        const k = clamp(Math.round(x), 0, n - 1);
        if (k === now) return;
        const first = now < 0;
        now = k;
        buttons.forEach((button, i) => {
          if (i === k) button.setAttribute("aria-current", "true");
          else button.removeAttribute("aria-current");
        });
        all.forEach((el, i) => el.setAttribute("aria-hidden", i !== k));
        if (prev) lock(prev, !k && "最初の1枚です");
        if (next) lock(next, k === n - 1 && "最後の1枚です");
        if (!first) pick?.(k);
      },
    });
    const step = (d) => R.go(R.aim + d, 224);
    prev?.addEventListener("click", () => step(-1));
    next?.addEventListener("click", () => step(1));
    box.tabIndex = 0;
    box.setAttribute("role", "group");
    box.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      step(d);
    });
    new ResizeObserver(() => R.draw()).observe(box);
    R.draw();
    return {
      get at() {
        return now;
      },
      go: (k) => R.go(k, 224),
    };
  }

  // ── ステップ表示 ── <div class="stepper"></div>。go(番号) で進み、最後まで進むとすべてがチェックになる
  function stepper(box, { items, at = 0 }) {
    const n = items.length;
    box.style.setProperty("--cols", n);
    box.setAttribute("role", "img");
    items.forEach((name, j) => {
      const step = make(`<span><i class="n"><b>${j + 1}</b>${glyph(CHECK)}</i></span>`);
      step.style.setProperty("--j", j);
      step.append(name);
      box.append(step);
    });
    const m = magnet(setNumber(box, "--v"), at);
    m.draw();
    const say = () => {
      const k = Math.min(at, n - 1);
      box.setAttribute(
        "aria-label",
        at >= n ? `すべてのステップが完了しました` : `${n}ステップ中${k + 1}：${items[k]}`,
      );
    };
    say();
    return {
      get at() {
        return at;
      },
      go(k, ms = 224) {
        at = clamp(k, 0, n);
        m.go(at, ms, () => clack(0.6));
        say();
      },
    };
  }

  Object.assign(kit.auto, {
    ".checks": checks,
    ".flip": flip,
    ".rate": rate,
    ".dent.span": span,
    ".plane": plane,
    ".compare": compare,
    ".sort": sort,
    ".password": password,
    ".area": area,
    ".ask": ask,
  });
  Object.assign(
    UI,
    kit.publish({
      work,
      skeleton,
      veil,
      refresh,
      getter,
      autosave,
      menu,
      pressmenu,
      checks,
      flip,
      swatches,
      rate,
      span,
      calendar,
      ask,
      search,
      password,
      digits,
      area,
      validate,
      drop,
      tags,
      sort,
      swipe,
      slide,
      knob,
      plane,
      compare,
      holes,
      zoom,
      dialog,
      pages,
      stepper,
    }),
    { hit, short, verify, keys },
  );
  Object.assign(kit, { wipe });
})();
