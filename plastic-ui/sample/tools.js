/* 詳細な入力・表・編集ツール・グラフ・コンパクト版のデモ。部品の動きは plastic-tools.js、ここは内容と、押したときの処理だけ */
{
  const P = PlasticUI;
  const { $, wait } = Art;
  const yen = (v) => `¥${v.toLocaleString("ja-JP")}`;
  const good = (words) => P.notice.show({ words, kind: "good" });

  // ── 詳細な入力 ──
  {
    const [across, down, angle] = $("mkNumbers").querySelectorAll(".number");
    const link = $("mkNumbers").querySelector("input");
    const size = { unit: "px", min: 1, max: 4096 };
    let ratio = 640 / 480;
    const w = P.number(across, {
      ...size,
      label: "幅",
      value: 640,
      input: (v) => (link.checked ? h.set(v / ratio, true) : hold()),
    });
    const h = P.number(down, {
      ...size,
      label: "高さ",
      value: 480,
      input: (v) => (link.checked ? w.set(v * ratio, true) : hold()),
    });
    const hold = () => (ratio = w.value / h.value);
    link.addEventListener("change", hold);
    P.number(angle, { label: "角度", unit: "°", min: 0, max: 359, value: 15, loop: true });
  }
  P.combo($("mkCombo"), {
    label: "楽器",
    value: 21,
    groups: [
      [
        "鍵盤",
        ["ピアノ", ["電子ピアノ", "でんしぴあの"], "オルガン", "チェレスタ", "アコーディオン"],
      ],
      [
        "弦",
        [
          "ギター",
          "エレキギター",
          "ベース",
          "バンジョー",
          "ハープ",
          "バイオリン",
          "チェロ",
          ["琴", "こと"],
          ["三味線", "しゃみせん"],
        ],
      ],
      [
        "管",
        [
          "フルート",
          "クラリネット",
          "サックス",
          "トランペット",
          "ホルン",
          "リコーダー",
          ["尺八", "しゃくはち"],
        ],
      ],
      [
        "打",
        [
          ["木琴", "もっきん"],
          ["鉄琴", "てっきん"],
          "ベル",
          "チャイム",
          "カウベル",
          "スネア",
          ["大太鼓", "おおだいこ"],
          "ハイハット",
          "シンバル",
        ],
      ],
    ],
  });
  P.color($("mkColor"), { value: "#49e0b2" });
  {
    const soon = new Date();
    soon.setDate(soon.getDate() + 3);
    soon.setHours(18, 0, 0, 0);
    P.datetime($("mkWhen"), { value: soon });
  }

  // ── 表と文章 ──
  {
    const total = () => {
      const sum = list.rows.reduce((all, row) => all + row.count * row.price, 0);
      $("mkTotal").textContent = yen(sum);
    };
    const list = P.table($("mkTable"), {
      label: "買い物",
      columns: [
        { key: "name", label: "品名", edit: true },
        { key: "count", label: "数", width: 52, edit: true, max: 999 },
        { key: "price", label: "単価", edit: true, show: yen, minor: true },
        { key: "sum", label: "金額", width: 84, value: (row) => row.count * row.price, show: yen },
      ],
      rows: [
        { name: "りんご", count: 3, price: 160 },
        { name: "牛乳", count: 2, price: 248 },
        { name: "食パン", count: 1, price: 198 },
        { name: "コーヒー豆(深いり、200 g、粉にしたもの)", count: 1, price: 980 },
        { name: "たまご", count: 2, price: 268 },
      ],
      change: total,
      remember: "sampleTable",
    });
    total();
  }
  P.copy($("mkValue1"));
  P.copy($("mkValue2"));
  {
    const button = $("mkLoad");
    const work = P.work(button);
    let times = 0;
    button.addEventListener("click", async () => {
      work.start("読み込んでいます");
      await wait(1200);
      if (times++ % 2) work.done("読み込みました");
      else work.fail("つながりません");
    });
    $("mkNews").addEventListener("click", () =>
      P.notice.show({ words: "会議の記録が更新されました", stay: true }),
    );
  }
  {
    const before = `:root {
  --face: #ffffff;
  --well: #eeeeee;
  --gap: 4px;
}
.key {
  min-height: 48px;
  border: 1px solid #ccc;
  background: var(--well);
}
.key.goal {
  background: var(--chip);
}`;
    const after = `:root {
  --face: #f9f7f9;
  --well: #f0edf0;
  --lift: 0 0 3px #3423;
  --gap: 3px;
}
.key {
  min-height: 48px;
  background: var(--well);
}
.key.goal {
  background: var(--chip);
}`;
    const code = P.code($("mkCode"), {
      value: after,
      base: before,
      change({ add, cut }) {
        $("mkCounts").textContent = `+${add} −${cut}`;
        $("mkCounts").setAttribute("aria-label", `追加${add}行、削除${cut}行`);
        P.lock($("mkRevert"), !add && !cut && "変更はありません");
      },
    });
    // 最初は、変更した行を選択しておく
    const at = after.indexOf("3px;\n}") + 3;
    code.input.setSelectionRange(at, at);
    code.input.dispatchEvent(new Event("input"));
    let written = null; // 元に戻す前のテキスト
    const swap = (from, to, words) => {
      const now = code.value;
      code.set(to);
      written = from ? now : null;
      P.lock($("mkRedo"), written === null && "やり直す操作がありません");
      good(words);
    };
    const revert = () => code.value !== before && swap(true, before, "元に戻しました");
    P.hold($("mkRevert").parentNode, { done: revert });
    P.hold($("mkRedo").parentNode, { done: () => swap(false, written, "やり直しました") });
    P.lock($("mkRedo"), "やり直す操作がありません");
  }

  // ── 編集ツール ──
  {
    const fields = [
      ["w", "幅", { unit: "px", min: 8, max: 640 }],
      ["h", "高さ", { unit: "px", min: 8, max: 400 }],
      ["turn", "角度", { unit: "°", min: 0, max: 359, loop: true }],
    ].map(([key, label, options], i) => ({
      key,
      field: P.number($("mkSizes").children[i], {
        ...options,
        label,
        caption: true,
        input: (v) => drawing.set({ [key]: v }),
      }),
    }));
    const drawing = P.shapes($("mkShapes"), {
      selected: [2],
      items: [
        { kind: "rect", x: 190, y: 222, w: 170, h: 120, color: "#70b7fa" },
        { kind: "oval", x: 330, y: 140, w: 120, h: 120, color: "#ffc93c" },
        { kind: "triangle", x: 470, y: 240, w: 130, h: 130, turn: 15, color: "#fc7e74" },
      ],
      change({ one, count, past }) {
        for (const { key, field } of fields) {
          field.enable(!!one, "先に図形を1つ選んでください");
          if (one) field.set(one[key], true);
        }
        for (const id of ["mkTwin", "mkDrop"]) P.lock($(id), !count && "先に図形を選んでください");
        P.lock($("mkUndo"), !past && "元に戻す操作がありません");
      },
    });
    P.hold($("mkUndo").parentNode, { done: drawing.undo });
    $("mkTwin").addEventListener("click", drawing.duplicate);
    P.hold($("mkDrop").parentNode, { done: drawing.remove });
  }
  {
    let kept = null; // すべて消去する前の譜面
    const beats = P.beats($("mkBeats"), {
      rows: [
        ["ソ", 784],
        ["ミ", 659.3],
        ["レ", 587.3],
        ["ド", 523.3],
        ["ラ", 440],
        ["下のソ", 392],
      ],
      on: [
        [3, 0],
        [1, 2],
        [0, 4],
        [1, 6],
        [5, 0],
        [4, 4],
        [2, 3],
        [2, 7],
      ],
      button: $("mkBeatsPlay"),
      change(on) {
        if (on.length) kept = null;
        P.lock($("mkBeatsClear"), !on.length && "消去する項目がありません");
        P.lock($("mkBeatsBack"), !kept && "元に戻す操作がありません");
      },
    });
    function back() {
      if (!kept) return;
      beats.set(kept);
      good("元に戻しました");
    }
    P.hold($("mkBeatsClear").parentNode, {
      done() {
        kept = beats.on;
        beats.clear();
        good("すべて消去しました");
        Art.last.undo = back;
      },
    });
    P.hold($("mkBeatsBack").parentNode, { done: back });
    P.lock($("mkBeatsBack"), "元に戻す操作がありません");
  }
  {
    // 波の高さも実際の音も、同じデータ [開始（秒）, 高さ（Hz）] から作る
    const notes = [
      [0, 523.3],
      [0.5, 659.3],
      [1, 784],
      [1.5, 1046.5],
      [2.5, 784],
      [3, 659.3],
      [3.5, 587.3],
      [4, 523.3],
      [5, 440],
      [5.5, 523.3],
      [6, 659.3],
      [6.5, 784],
      [7, 880],
      [8, 784],
      [8.5, 659.3],
      [9, 587.3],
      [9.5, 659.3],
      [10, 523.3],
    ];
    const length = 12;
    const loud = (t) =>
      notes.reduce(
        (all, [s, hz]) => (t < s ? all : all + Math.exp((s - t) * 2.6) * (1 - (hz - 440) / 2600)),
        0,
      );
    const bars = Array.from(
      { length: 72 },
      (_, i) => loud(((i + 0.5) * length) / 72) * 0.62 + 0.05 * Math.abs(Math.sin(i * 7.3)),
    );
    function load(ac) {
      const rate = 22050;
      const buffer = ac.createBuffer(1, rate * length, rate);
      const data = buffer.getChannelData(0);
      for (const [start, hz] of notes) {
        const from = Math.floor(start * rate);
        const n = Math.min(data.length - from, rate * 2);
        for (let i = 0; i < n; i++) {
          const t = i / rate;
          const wave =
            Math.sin(2 * Math.PI * hz * t) * 0.7 +
            Math.sin(2 * Math.PI * hz * 2.01 * t) * 0.16 * Math.exp(-t * 4);
          data[from + i] += Math.min(1, t * 200) * Math.exp(-t * 2.6) * wave;
        }
      }
      return buffer;
    }
    P.waveform($("mkWave"), {
      length,
      bars,
      load,
      button: $("mkWavePlay"),
      change(_, words) {
        if ($("mkWaveTime").textContent !== words) $("mkWaveTime").textContent = words;
      },
    });
  }
  {
    const picture = $("mkPicture");
    const views = ["0 0 640 480", "60 40 240 180", "400 120 200 150", "150 300 240 180"];
    $("mkPhotos").addEventListener("change", (e) => {
      const i = [...$("mkPhotos").querySelectorAll("input")].indexOf(e.target);
      picture.setAttribute("viewBox", views[i]);
      if (!P.calm) picture.animate([{ opacity: 0.2 }, { opacity: 1 }], 192);
    });
    P.panes($("mkPanes"), { home: (width) => (width < 440 ? 0.4 : 0.3) });
    const path = (d) => `<path d="${d}"/>`;
    const tools = [
      {
        name: "左右に反転",
        solid: true,
        icon: path("M12 3v18M8.5 7L3.5 17h5zM15.5 7l5 10h-5z"),
      },
      {
        name: "上下に反転",
        solid: true,
        icon: path("M3 12h18M7 8.5L17 3.5v5zM7 15.5l10 5v-5z"),
      },
      {
        name: "白黒",
        css: "grayscale(1)",
        icon: path("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16v16M14.5 5v14M17 7v10"),
      },
      {
        name: "明るく",
        css: "brightness(1.25)",
        solid: true,
        icon: path(
          "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
        ),
      },
      {
        name: "あざやか",
        css: "saturate(1.7)",
        solid: true,
        icon: path("M12 3.5q6 7 6 11a6 6 0 0 1-12 0q0-4 6-11z"),
      },
      {
        name: "ぼかす",
        css: "blur(5px)",
        icon: path("M5 6h.1M12 6h.1M19 6h.1M5 12h.1M12 12h.1M19 12h.1M5 18h.1M12 18h.1M19 18h.1"),
      },
    ];
    const on = tools.map(() => false);
    const flips = ["--flip-x", "--flip-y"].map((name) =>
      P.magnet((x) => picture.style.setProperty(name, x.toFixed(4))),
    );
    P.toolbar($("mkTools"), {
      tools,
      change(i, v) {
        on[i] = v;
        flips.forEach((m, j) => m.go(+on[j], 224));
        picture.style.filter =
          tools.flatMap(({ css }, j) => (css && on[j] ? [css] : [])).join(" ") || "none";
      },
    });
  }

  // ── 数字とグラフ ──
  {
    const whole = (v) => Math.round(v).toLocaleString("ja-JP");
    const add = (list) => list.reduce((a, b) => a + b, 0);
    // 60 日分のサンプルデータ。後半が今回、前半が比較対象
    const wave = (size, swing, grow, shift) =>
      Array.from({ length: 60 }, (_, i) => {
        const beat = swing * Math.sin(i * 0.9 + shift) + 0.12 * Math.sin(i * 2.7 + shift * 3);
        return size * (1 + beat + grow * (i / 60));
      });
    const kinds = [
      { name: "視聴回数", unit: "回", data: wave(1480, 0.22, 0.5, 1), sum: add, words: whole },
      {
        name: "視聴時間",
        data: wave(212, 0.14, -0.12, 4),
        sum: (list) => add(list) / list.length,
        words: P.clock,
        top: (v) => Math.ceil(v / 120) * 120,
      },
      {
        name: "登録",
        unit: "人",
        data: wave(11, 0.4, 0.9, 2.2).map(Math.round),
        sum: add,
        words: whole,
      },
    ];
    const WEEK = "日月火水木金土";
    const today = new Date();
    let kind = kinds[0];
    let days = 7;
    const date = (i) =>
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - days + 1 + i);
    const two = (n) => String(n).padStart(2, "0");
    const day = (d) => `${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    const long = (d) => `${d.getFullYear()}-${day(d)}(${WEEK[d.getDay()]})`;
    const chart = P.chart($("mkChart"), {
      label: "日",
      pick(i) {
        $("mkDay").textContent = long(date(i));
        $("mkValue").textContent = kind.words(kind.data.slice(-days)[i]);
      },
    });
    const cards = P.cards($("mkCards"), {
      items: kinds.map(({ name }) => name),
      pick(k) {
        kind = kinds[k];
        draw();
      },
    });
    function draw() {
      const values = kind.data.slice(-days);
      const axis = values.map((_, i) => {
        const d = date(i);
        if (days === 7) return WEEK[d.getDay()];
        return (days - 1 - i) % 7 === 3 ? day(d) : "";
      });
      chart.show({
        values,
        axis,
        words: kind.words === whole ? (v) => P.short(v) : kind.words,
        top: kind.top?.(Math.max(...values)),
        lines: kind.top && 2,
        say: (i) => `${long(date(i))}、${kind.name}${kind.words(values[i])}${kind.unit ?? ""}`,
      });
    }
    function count() {
      cards.show(
        kinds.map(({ data, sum, words, unit }) => {
          const now = sum(data.slice(-days));
          const old = sum(data.slice(-2 * days, -days));
          return { words: words(now), unit, rate: Math.round((now / old - 1) * 100) };
        }),
      );
    }
    $("mkSpan").addEventListener("change", (e) => {
      days = +e.target.value;
      count();
      draw();
    });
    count();
    draw();
  }

  // ── コンパクト版 ──
  {
    const panel = $("mkPanel");
    const scale = $("mkScale");
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const resize = (name) => {
      panel.classList.toggle("small", name === "small");
      panel.classList.toggle("large", name === "large");
    };
    scale.querySelector(`[value=${fine ? "small" : "large"}]`).checked = true;
    P.sync(scale.parentNode);
    resize(fine ? "small" : "large");
    scale.addEventListener("change", (e) => {
      resize(e.target.value);
      if (!P.calm) panel.animate([{ opacity: 0.3 }, { opacity: 1 }], 160);
    });
    const sizes = [
      ["幅", 320],
      ["高さ", 240],
    ].map(([label, value], i) => {
      const box = panel.querySelectorAll(".number")[i];
      const options = { label, value, unit: "px", min: 1, max: 4096, caption: true };
      return { value, field: P.number(box, options) };
    });
    const blend = P.combo($("mkBlend"), {
      label: "描画モード",
      value: 1,
      groups: [
        ["基本", ["ふつう", ["乗算", "じょうざん"], "スクリーン"]],
        [
          "暗く",
          [
            ["比較(暗)", "ひかくあん"],
            ["焼き込みカラー", "やきこみからー"],
            ["焼き込み(リニア)", "やきこみりにあ"],
          ],
        ],
        [
          "明るく",
          [
            ["比較(明)", "ひかくめい"],
            ["覆い焼きカラー", "おおいやきからー"],
            ["加算", "かさん"],
          ],
        ],
        ["強く", ["オーバーレイ", "ソフトライト", "ハードライト"]],
      ],
    });
    $("mkApply").addEventListener("click", () => P.done($("mkApply"), "適用しました"));
    P.hold($("mkReset").parentNode, {
      done() {
        panel.reset();
        P.sync(panel);
        for (const { value, field } of sizes) field.set(value, true);
        blend.set(1);
        good("初期値に戻しました");
      },
    });
  }
  P.init();
}
