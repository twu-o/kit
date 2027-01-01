/* タイマー・部品・画面の例のデモ。部品の動きは plastic-ui.js、ここは内容と、押したときの処理だけ */
{
  const P = PlasticUI;
  const { icon, $ } = Art;
  const two = (n) => String(n).padStart(2, "0");
  const say = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const { word } = P.kit;

  // ── 上の帯 ── 選択した設定は保存し、次に開いたときも使う
  [...$("tone").children].forEach((b, i) => (b.innerHTML = icon(`t${i + 1}`)));
  {
    const TONES = ["one", "gray", ""];
    const tones = P.groove($("tone"), {
      pick(k) {
        P.tone(TONES[k]);
        P.memory.set("tone", k);
      },
    });
    tones.select(P.memory.get("tone") ?? 0);
    // 狭い画面では、配色の切り替えを「使っている色」の部分に置く
    const wide = matchMedia("(min-width: 512px)");
    const place = () => $(wide.matches ? "toneBar" : "toneSpot").append($("tone"));
    wide.addEventListener("change", place);
    place();
  }
  P.bar({
    box: $("bar"),
    top: $("toTop"),
    sound: $("snd").parentNode,
    still: $("move").parentNode,
    dim: $("room").parentNode,
    link: $("share"),
  });

  // ── タイマー ── 数字を回して設定する。回している間は時間を止め、離したら続きから進める
  {
    const roll = $("roll");
    const go = $("go");
    const time = { left: 17 * 60 + 24, set: 25 * 60, end: 0, run: true, held: false, blink: 0 };
    const wheels = [23, 59, 59].map((max, i) =>
      P.wheel(roll.querySelectorAll(".wheel")[i], { max, hold: touch, land: set }),
    );
    const rest = () => Math.max(0, (time.end - Date.now()) / 1000);
    const light = (on) => roll.classList.toggle("out", !on);
    const clock = (d) => [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(":");
    let beat = 0;

    function touch() {
      if (!time.held && time.run) time.left = rest();
      time.held = true;
      time.blink = 0;
    }
    function set() {
      if (wheels.some((w) => w.busy)) return;
      const [h, m, s] = wheels.map((w) => w.value);
      const left = h * 3600 + m * 60 + s;
      if (left !== Math.ceil(time.left - 1e-6)) time.left = time.set = left;
      time.held = false;
      run(time.run);
    }
    function paint(first) {
      const s = Math.ceil(time.left - 1e-6);
      const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
      if (!time.held) parts.forEach((v, i) => wheels[i].set(v, first));
      const end = new Date(time.run ? time.end : Date.now() + time.left * 1000);
      say($("end"), time.left ? clock(end) : "--:--:--");
      say($("rest"), `残り${parts[0] ? `${parts[0]}時間` : ""}${parts[1]}分${parts[2]}秒`);
      word(go, time.run ? "一時停止" : "開始");
      P.lock(go, !time.left && !time.set && "先に時間を設定してください");
      go.closest(".unit").classList.toggle("run", time.run);
      if (!time.blink) light(true);
    }
    function run(on) {
      time.run = on && time.left > 0;
      time.blink = 0;
      if (time.run) time.end = Date.now() + time.left * 1000;
      say(
        $("state"),
        time.run ? "カウントダウン中" : time.left > 0 ? "一時停止中" : "時間を設定してください",
      );
      paint();
      next();
    }
    // 秒が変わる瞬間に合わせて動かす。終わったら、数字が 6 回ゆっくり薄くなる
    function next() {
      clearTimeout(beat);
      if (time.blink > 0) beat = setTimeout(tick, 384);
      else if (time.run) beat = setTimeout(tick, ((time.end - Date.now()) % 1000) + 4);
      else if (time.left) beat = setTimeout(tick, 1004 - (Date.now() % 1000)); // 終了時刻を進める
    }
    function tick() {
      if (time.blink > 0) {
        time.blink--;
        light(P.calm || time.blink % 2 === 0);
      } else if (!time.run) paint();
      else if (!time.held) {
        time.left = rest();
        if (!time.left) {
          time.run = false;
          time.blink = 12;
          say($("state"), "時間になりました");
          P.clack();
        }
        paint();
      }
      next();
    }
    go.addEventListener("click", () => {
      if (!time.left) time.left = time.set;
      run(!time.run);
    });
    $("reset").addEventListener("click", () => {
      for (const w of wheels) w.halt();
      time.held = false;
      time.left = time.set;
      run(false);
    });
    document.addEventListener("visibilitychange", () => {
      if (time.held) return;
      if (time.run) time.left = rest();
      paint(true);
      next();
    });
    time.end = Date.now() + time.left * 1000;
    // ボタンの文字を要素で包み終わってから始める
    P.init($("reset").parentNode);
    paint(true);
    next();
  }

  // ── 深さの図 ── 面の断面図
  {
    function slab(depth, { chip, flat, color = "--chip" }) {
      const floor = 24 + depth;
      const top = flat
        ? "M1 24H159V72H1Z"
        : `M1 24H32Q36 24 36 28V${floor - 4}Q36 ${floor} 40 ${floor}H120Q124 ${floor} 124 ${floor - 4}V28Q124 24 128 24H159V72H1Z`;
      const edge = top.replace("M1 ", "M0 ").replace("H159V72H1Z", "H160"); // 断面の上側の線だけを引く
      const id = `cut${depth}${chip ? color.slice(2) : ""}`;
      const bottom = depth > 14 && !chip ? "--press" : "--well";
      const lines = Array.from(
        { length: 28 },
        (_, i) => `<path d="M${i * 8 - 52} 72l48-48"/>`,
      ).join("");
      return `<svg viewBox="0 0 160 80" aria-hidden="true"><clipPath id="${id}"><path d="${top}"/></clipPath>
        ${flat ? "" : `<path d="M36 24H124V${floor}H36Z" fill="var(${bottom})"/>`}<path d="${top}" fill="var(--face)"/>
        <g clip-path="url(#${id})" stroke="var(--print)" stroke-width=".8" opacity=".45">${lines}</g>
        ${chip ? `<path d="M36 ${floor - 10}H124V${floor - 4}Q124 ${floor} 120 ${floor}H40Q36 ${floor} 36 ${floor - 4}Z" fill="var(${color})"/>` : ""}
        <path d="${edge}" fill="none" stroke="var(--ink)" stroke-width="1.5"/></svg>`;
    }
    $("states").innerHTML = [
      ["", "通常", "浅いくぼみです。底は面とほぼ同じ白です。", 14, {}],
      ["over", "ホバー", "押したときの半分だけ深くなります。", 18, {}],
      ["down", "押下・オン", "深くなり、影が広がります。オンの間も同じ深さです。", 22, {}],
      ["goal", "主要なボタン", "色のチップが入ります。1画面に1つだけです。", 14, { chip: true }],
      [
        "deep",
        "削除ボタン",
        "チップが失敗の色になります。長押しで実行します。",
        14,
        { chip: true, color: "--bad" },
      ],
      ["flat", "無効", "くぼみがなく平らです。押すと、理由を表示します。", 0, { flat: true }],
    ]
      .map(
        ([cls, name, text, depth, look]) =>
          `<li>${slab(depth, look)}<span class="dent key ${cls}" aria-hidden="true"><span class="lb">${cls === "deep" ? "削除" : "追加"}</span></span><div><h3>${name}</h3><p class="say">${text}</p></div></li>`,
      )
      .join("");
  }

  // ── 部品 ──
  $("add").addEventListener("click", () => P.done($("add"), "追加しました"));
  for (const [id, words] of [
    ["keepIt", "保存しました"],
    ["sendIt", "送信しました"],
  ])
    P.hold($(id).parentNode, {
      done() {
        P.done($(id), words);
        P.notice.show({ words, kind: "good" });
      },
    });
  P.rail($("rail"), {
    items: [
      "うみ",
      "もり",
      "ゆうひ",
      "まち",
      "はな",
      "そら",
      "レモン",
      "ぶどう",
      "いちご",
      "わかば",
    ],
    at: 1,
    prev: $("prev"),
    next: $("next"),
  });
  P.ring($("orb"), {
    label: "ツール",
    items: [
      ["ペン", ["細い", "ふつう", "太い"]],
      ["消す", ["小", "中", "大"]],
      ["図形", ["丸", "四角", "線", "矢印"]],
      ["文字", ["見出し", "本文", "注"]],
      ["塗り", ["全体", "一部", "線だけ"]],
    ],
    value: [0, 2],
  });
  P.counter($("people"), { min: 1, value: 2 });

  // トレイの上のアイテム。削除すると移動先へ吸い込まれ、元に戻すと元の位置へ戻る
  function tray(id, target) {
    const box = $(id);
    const shapes = [
      '<circle cx="12" cy="12" r="9"/>',
      '<path d="M12 3.5l10 17H2z"/>',
      '<rect x="4" y="4" width="16" height="16" rx="1.5"/>',
    ];
    box.innerHTML = shapes
      .map((shape) => `<span class="tile"><svg viewBox="0 0 24 24">${shape}</svg></span>`)
      .join("");
    const all = [...box.children].map((el) => {
      let way = [0, 0];
      const m = P.magnet((x) => {
        el.style.transform = x
          ? `translate(${way[0] * x}px, ${way[1] * x}px) scale(${1 - 0.8 * x})`
          : "";
        el.style.opacity = Math.min(1, (1 - x) * 4);
      });
      return {
        m,
        aim() {
          const [a, b] = [box.getBoundingClientRect(), target.getBoundingClientRect()];
          way = [
            b.left + b.width / 2 - a.left - el.offsetLeft - el.offsetWidth / 2,
            b.top + b.height / 2 - a.top - el.offsetTop - el.offsetHeight / 2,
          ];
        },
      };
    });
    let n = all.length;
    return {
      get empty() {
        return n === 0;
      },
      get full() {
        return n === all.length;
      },
      lean() {
        if (!n) return;
        all[n - 1].aim();
        all[n - 1].m.lean(0.07);
      },
      back() {
        if (n) all[n - 1].m.go(0, 128);
      },
      take() {
        if (!n) return;
        const thing = all[--n];
        thing.aim();
        thing.m.go(1, 256, () => P.clack());
      },
      give() {
        if (n < all.length) all[n++].m.go(0, 256, () => P.clack());
      },
    };
  }
  {
    const [remove, undo] = [$("remove"), $("undo")];
    const things = tray("tray", remove);
    const fit = () => {
      P.lock(remove, things.empty && "削除するアイテムがありません");
      P.lock(undo, things.full && "元に戻す操作がありません");
    };
    P.hold(remove.parentNode, {
      start: things.lean,
      cancel: things.back,
      done() {
        things.take();
        P.notice.show({ words: "1件を削除しました", kind: "good" });
        fit();
        Art.last.undo = back;
      },
    });
    function back() {
      if (things.full) return;
      things.give();
      P.notice.show({ words: "元に戻しました", kind: "good" });
      fit();
    }
    P.hold(undo.parentNode, { done: back });
    fit();
  }
  P.keys([{ key: "z", name: "元に戻す", run: () => Art.last.undo?.() }]);
  {
    const show = (x) => {
      P.dots($("dots"), x);
      $("dotsv").firstElementChild.textContent = Math.round(x * 100);
    };
    show(0.65);
    let timer = 0;
    $("load").addEventListener("click", () => {
      if (timer) return; // 終わる前にもう一度押しても、受け付けない
      let x = 0;
      show(x);
      timer = setInterval(() => {
        x = Math.min(1, x + 0.05);
        show(x);
        if (x < 1) return;
        clearInterval(timer);
        timer = 0;
        P.done($("load"), "読み込みました");
      }, 128);
    });
  }

  // ── 画面の例 ── 画像のエクスポート
  {
    const form = $("exp");
    const [quality, clear] = [$("quality"), $("clear")];
    const picked = (name) => form.querySelector(`[name=${name}]:checked`).value;
    P.init(form);
    // 無効になったらオフ（スライダーは 0）にし、有効に戻ったら前の値に戻す
    const kept = new Map();
    function able(input, ok, why) {
      const key = input.type === "checkbox" ? "checked" : "value";
      if (!ok && !kept.has(input)) {
        kept.set(input, input[key]);
        input[key] = key === "checked" ? false : input.min;
      } else if (ok && kept.has(input)) {
        input[key] = kept.get(input);
        kept.delete(input);
      }
      P.lock(input, !ok && why);
    }
    const name = $("outn");
    const ends = P.slip(name);
    const stamp = () => {
      const d = new Date();
      const day = [d.getMonth() + 1, d.getDate()].map(two).join("");
      const time = [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join("");
      return `${d.getFullYear()}${day}-${time}`;
    };
    function fit() {
      const type = picked("type");
      const size = +picked("size");
      able(quality, type !== "png", "PNGでは画質を選べません");
      able(clear, type !== "jpg", "JPEGでは背景を透明にできません");
      P.sync(form);
      $("ground").classList.toggle("no", clear.checked);
      // 補足がなければ、題名を入れる
      name.textContent = `Proto_${$("fname").value.trim() || "灯台"}-${stamp()}.${type}`;
      ends();
      $("outs").textContent = `${640 * size} × ${480 * size} px`;
    }
    form.addEventListener("change", (e) => e.target !== quality && fit());
    $("fname").addEventListener("input", fit);
    fit();

    // ボタンの色が左から広がり、完了するとチェックに変わる
    const gauge = P.gauge($("export"));
    const run = P.magnet((x) => gauge.busy && gauge.set(x));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (gauge.busy) return;
      gauge.start("エクスポートしています");
      run.jump(0);
      run.play({ ms: 2400, f: (t) => t / 2400, done: () => gauge.done("エクスポートしました") });
    });
    $("cancel").addEventListener("click", () => {
      run.stop();
      gauge.stop();
      kept.clear();
      for (const input of [quality, clear]) P.lock(input, false);
      form.reset();
      fit();
    });
  }

  // ── 使っている色・読み込み方 ──
  $("pal").innerHTML = [
    ["面", "#f9f7f9", "#393c43", "face"],
    ["くぼみの底", "#f0edf0", "#32353b", "well"],
    ["白いチップ", "#ffffff", "#555962", "tile"],
    ["成功", "#5bb840", "", "good"],
    ["失敗", "#f86f3e", "", "bad"],
    ["リンク", "#00775a", "#49e0b2", "link"],
    ["背景", "#e6e0dc", "#1f1f22", "table"],
    ...Art.COLORS,
  ]
    .map(
      ([name, light, dark, key]) =>
        `<li style="--c:${key ? `var(--${key})` : light}"><i></i><b>${name}</b>${[
          [dark, "d"],
          [light, "l"],
        ]
          .map(([hex, cls]) =>
            hex
              ? `<button type="button" class="dent key n ${cls}">${hex.toUpperCase()}</button>`
              : "",
          )
          .join("")}</li>`,
    )
    .join("");
  for (const button of $("pal").querySelectorAll("button")) P.copy(button);
  P.snippet($("code"));
  P.init();
  // 途中で数字のフォントが切り替わって動くのを防ぐ
  for (const weight of [500, 700, 800]) document.fonts?.load(`${weight} 16px "M PLUS 1p"`, "0%");
}
