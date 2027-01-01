/* 読み込み・選択・入力・操作・表示と移動のデモ。部品の動きは plastic-ops.js、ここは内容と、押したときの処理だけ */
{
  const P = PlasticUI;
  const { stamp, $, wait } = Art;
  const svg = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const PATHS = {
    again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 3.5v4.5H15"/>',
    tack: '<path d="M9 4h6l-.8 6 3.3 3.5h-11L9.8 10zM12 14v6.5"/>',
    bars: '<path d="M6 8h12M6 12h12M6 16h12"/>',
    crop: '<path d="M7 3v14h14M3 7h14v14"/>',
    type: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  };
  const icon = (name) => (PATHS[name] ? svg(PATHS[name]) : Art.icon(name));
  for (const el of document.querySelectorAll("[data-icon]")) {
    const inKey = el.classList.contains("key");
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
    if (!inKey) el.firstElementChild.classList.add("glyph");
    if (el.localName === "i") el.replaceWith(el.firstElementChild);
  }

  // ── 読み込み表示 ──
  {
    const turn = P.work($("opTurn"));
    $("opTurn").addEventListener("click", async () => {
      turn.start("変換しています");
      await wait(2400);
      turn.done("変換しました");
    });
    const sync = P.work($("opSync"));
    let times = 0;
    $("opSync").addEventListener("click", async () => {
      sync.start("同期しています");
      await wait(1600);
      if (times++ % 2) sync.done("同期しました");
      else sync.fail("同期できませんでした");
    });
    // 画面外にある間は止めておく
    new IntersectionObserver(([e]) => {
      for (const el of $("opWaits").children) el.classList.toggle("rest", !e.isIntersecting);
    }).observe($("opWaits"));
  }
  {
    const shapes = {
      paper: '<path d="M6 3h8l4 4v14H6z"/>',
      photo: '<path d="M3 5h18v14H3zM5.5 16.5h13L14 10l-3.5 4.5L8.5 12z" fill-rule="evenodd"/>',
      list: '<path d="M4 5h3v3H4zM9 5h11v3H9zM4 10.5h3v3H4zM9 10.5h11v3H9zM4 16h3v3H4zM9 16h11v3H9z"/>',
    };
    const row = (shape, title, note) => ({ icon: svg(shapes[shape]), title, note });
    const lists = [
      [
        row("paper", "設計メモ", stamp(8052)),
        row("photo", "灯台の写真", stamp(93784)),
        row("list", "買い物の一覧", stamp(271828)),
      ],
      [
        row("paper", "会議の記録", stamp(316)),
        row("paper", "設計メモ", stamp(8052)),
        row("photo", "灯台の写真", stamp(93784)),
      ],
    ];
    const rows = P.skeleton($("opRows"));
    let k = 0;
    rows.show(lists[0]);
    $("opRowsAgain").addEventListener("click", async (e) => {
      const button = e.currentTarget;
      if (button.ariaBusy === "true") return;
      button.ariaBusy = "true";
      rows.loading();
      P.tell("一覧を読み込んでいます");
      await wait(1800);
      k = 1 - k;
      await rows.show(lists[k]);
      P.tell("一覧を読み込みました");
      button.ariaBusy = "false";
    });
  }
  {
    $("opPhoto").innerHTML = Art.scene(0);
    const veil = P.veil($("opPhoto"));
    let on = false;
    $("opPhotoAgain").addEventListener("click", async () => {
      if (on) return;
      on = true;
      veil.cover();
      P.tell("画像を読み込んでいます");
      await wait(640);
      for (let x = 0; x < 1; x += 0.03 + Math.random() * 0.08) {
        veil.set(x);
        await wait(96 + Math.random() * 96);
      }
      veil.set(1);
      P.tell("画像を読み込みました");
      on = false;
    });
  }
  {
    const names = [
      "夕焼けの写真",
      "会議の記録",
      "設計メモ",
      "灯台の写真",
      "買い物の一覧",
      "旅のしおり",
      "読みたい本",
    ];
    const slab = $("opPull").querySelector(".slab");
    let at = 3;
    const draw = (first) => {
      slab.innerHTML = [0, 1, 2, 3]
        .map((j) => {
          const when = stamp((j + first) * 3142);
          return `<div class="letter"><span>${names[(at + j) % names.length]}</span><small class="n">${when}</small></div>`;
        })
        .join("");
    };
    draw(1);
    const pull = P.refresh($("opPull"), {
      async load() {
        await wait(1500);
        at = (at + names.length - 1) % names.length;
        draw(0);
        if (!P.calm) slab.firstElementChild.animate([{ opacity: 0 }, { opacity: 1 }], 192);
      },
    });
    $("opPullAgain").addEventListener("click", pull.run);
  }
  {
    let timer = 0;
    let x = 0;
    const step = () => {
      x = Math.min(1, x + 0.05 + Math.random() * 0.11);
      get.set(x);
      if (x < 1) timer = setTimeout(step, 288 + Math.random() * 160);
    };
    const get = P.getter($("opGet"), {
      start() {
        x = 0;
        timer = setTimeout(step, 160);
      },
      stop: () => clearTimeout(timer),
      end: () => setTimeout(get.reset, 1600), // デモのため元に戻す
    });
  }
  P.autosave($("opMemo").parentNode, { save: () => wait(1000) });

  // ── 選択 ──
  P.menu($("opMenu"), {
    label: "並び順",
    items: ["新しい順", "古い順", "名前順", "大きい順", "種類ごと"],
    value: 2,
  });
  P.swatches($("opColors"), { items: Art.COLORS, value: 5 });
  {
    const time = (v) => `${String(Math.floor(v / 2)).padStart(2, "0")}:${v % 2 ? "30" : "00"}`;
    P.span($("opSpan"), {
      text: time,
      show: (lo, hi) => ($("opSpanText").textContent = `${time(lo)} – ${time(hi)}`),
    });
  }
  {
    // 選択した日と今日が、どちらも同じ月に表示されるようにする
    const today = new Date();
    const d = today.getDate();
    P.calendar($("opDate"), {
      today,
      value: new Date(today.getFullYear(), today.getMonth(), d > 15 ? d - 9 : d + 9),
    });
  }

  // ── 入力 ──
  {
    const words = ["うみべ", "うみがめ", "やま", "やまびこ", "そら", "そらまめ"];
    $("opHits").innerHTML = words.map((w) => `<span>${w}</span>`).join("");
    const none = document.createElement("p");
    none.textContent = "見つかりませんでした";
    none.hidden = true;
    $("opHits").append(none);
    P.search($("opSearch"), {
      find(q) {
        const hits = words.map((w, i) => {
          const el = $("opHits").children[i];
          el.hidden = !P.hit(el, w, q);
          return !el.hidden;
        });
        none.hidden = hits.some(Boolean);
        $("opHitCount").textContent = q ? `${hits.filter(Boolean).length}件` : "";
      },
    });
  }
  P.password($("opPassBox"), { strength: $("opStrength") });
  {
    const code = P.digits($("opDigits"), {
      check: async (value) => {
        await wait(1400);
        return value !== "000000";
      },
      done: () => setTimeout(code.reset, 1600), // デモのため元に戻す
    });
  }
  P.area($("opAreaBox"), { remain: $("opRemain"), max: 60 });
  {
    const mail = P.validate($("opMailBox"), {
      hint: $("opMailHint"),
      test(value) {
        if (!value) return "メールアドレスを入力してください";
        const [name, place, ...more] = value.split("@");
        if (place === undefined) return "@を入力してください";
        if (more.length) return "@を1つにしてください";
        if (!name) return "@の前を入力してください";
        if (!place) return "@の後を入力してください";
        if (!/^[^.]+(\.[^.]+)+$/.test(place)) return "「.com」などの末尾まで入力してください";
        return "";
      },
    });
    mail.check(); // デモのため、最初から入力エラーを表示する
  }
  P.drop($("opDrop"));
  P.tags($("opTags"), { value: ["海", "旅行"] });

  // ── 操作 ──
  {
    const row = P.swipe($("opSwipe"), {
      remove() {
        P.notice.show({ words: "海の写真を削除しました", kind: "good" });
        setTimeout(() => row.back(), 1600); // デモのため元に戻す
      },
    });
    const slide = P.slide($("opSlide"), {
      done() {
        P.tell("注文しました");
        setTimeout(slide.reset, 1800);
      },
    });
  }
  P.knob($("opKnob"), { value: 6 });
  {
    const text = (v) => (v < 0 ? `−${-v}` : v);
    P.plane($("opPlane"), {
      show(x, y) {
        $("opX").textContent = text(x);
        $("opY").textContent = text(y);
      },
    });
  }
  $("opCompare").insertAdjacentHTML("afterbegin", Art.scene(3) + Art.scene(3));
  {
    const puzzle = P.holes($("opHoles"), {
      items: [
        ["丸", '<circle cx="12" cy="12" r="9"/>'],
        ["三角", '<path d="M12 3.5l10 17H2z"/>'],
        ["四角", '<rect x="4" y="4" width="16" height="16" rx="1.5"/>'],
      ],
      holes: [1, 2, 0],
      done() {
        P.tell("すべてはまりました");
        setTimeout(puzzle.reset, 1400); // デモのため元に戻す
      },
    });
  }
  $("opZoom").innerHTML = Art.scene(7);
  P.zoom($("opZoom"), { minus: $("opMinus"), plus: $("opPlus") });

  // ── 表示と移動 ──
  {
    // 変更した設定は、保存するまで反映しない。保存せずに閉じると破棄する
    const el = $("opSetBox");
    const inputs = [...el.querySelectorAll("input")];
    const first = inputs.map((input) => input.checked);
    let kept = P.memory.get("sampleSet") ?? first;
    const load = (list) => {
      inputs.forEach((input, i) => (input.checked = list[i]));
      P.sync(el);
    };
    const box = P.dialog(el, { from: $("opSet") });
    load(kept);
    el.addEventListener("close", () => load(kept));
    P.hold($("opFirst").parentNode, { done: () => load(first) });
    P.hold($("opKeep").parentNode, {
      done() {
        kept = inputs.map((input) => input.checked);
        P.memory.set("sampleSet", kept);
        box.close(() => P.notice.show({ words: "設定を保存しました", kind: "good" }));
      },
    });
  }
  {
    // 画像と、編集を再開できるファイルの、どちらかを選ぶ
    const box = P.dialog($("opOutBox"), { from: $("opOut") });
    $("opQuick").innerHTML = [
      ["画像", "PNG", "photo"],
      ["編集用", "JSON", "file"],
    ]
      .map(
        ([name, type, key]) =>
          `<div data-names="off"><button type="button" class="dent key sq" aria-label="${name}(${type})" data-type="${type}">${icon(key)}</button><span aria-hidden="true">${name}(${type})</span></div>`,
      )
      .join("");
    $("opQuick").addEventListener("click", (e) => {
      const type = e.target.closest("button")?.dataset.type;
      const name = `Proto_灯台-${stamp().replace(/[-:]/g, "").replace(" ", "-")}.${type?.toLowerCase()}`;
      if (type)
        box.close(() => P.notice.show({ words: `${name}をエクスポートしました`, kind: "good" }));
    });
  }
  {
    const items = ["コピー", "複製", "固定", "エクスポート"];
    const button = $("opPress").firstElementChild;
    P.pressmenu($("opPress"), { items, pick: (k) => P.done(button, `${items[k]}しました`) });
  }
  $("opPages").innerHTML = [2, 1, 5, 6].map(Art.scene).join("");
  P.pages($("opPages"), { pager: $("opPager"), prev: $("opPrev"), next: $("opAfter") });
  {
    const items = ["受付", "準備", "発送", "到着"];
    const steps = P.stepper($("opSteps"), { items, at: 1 });
    const [back, next] = [$("opBack"), $("opNext")];
    function go(k) {
      steps.go(k);
      P.lock(back, !k && "最初の項目です");
      P.lock(next, k === items.length && "配達済みです");
      P.tell(items[k] ?? "届きました");
    }
    back.addEventListener("click", () => go(steps.at - 1));
    next.addEventListener("click", () => go(steps.at + 1));
  }
  P.init();
}
