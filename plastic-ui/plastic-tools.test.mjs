// plastic-tools.js と plastic-tools.css（詳細な入力・表・編集ツール・グラフ・コンパクト版）を、ブラウザーで動かしてテストする。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browserTests } from "../scripts/browser.mjs";

const read = (name) => readFileSync(new URL(`./${name}`, import.meta.url), "utf8");
const scripts = ["plastic-ui.js", "plastic-ops.js", "plastic-tools.js"].map(read);
const style = ["plastic-ui.css", "plastic-ops.css", "plastic-tools.css"].map(read).join("");

const pageHtml = `<!DOCTYPE html><html lang="ja" class="one"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${style}</style>
<style>body{margin:16px;font:16px/1.5 sans-serif;background:#f9f7f9} main{display:grid;gap:24px;width:360px}
main > button{justify-self:start}</style>
<main>
  <div class="dent field number" id="wide"></div>
  <div class="dent field number" id="angle"></div>
  <div class="combo" id="font"></div>
  <div class="color" id="paint"></div>
  <div class="dent field datetime" id="when" role="group" aria-label="公開"></div>
  <div class="dent table" id="list"></div>
  <div class="fold" id="more"><h4><button type="button" class="dent key"><span class="lb">詳細</span></button></h4><div><div><div style="height:900px">長い内容</div></div></div></div>
  <div class="dent field code-field" id="code"></div>
  <div class="code" id="show"><pre><code>// 数
const a = 1;
say("海");</code></pre></div>
  <div class="dent shapes" id="art"></div>
  <div class="dent beats" id="beats"></div><button type="button" class="dent key pill goal" id="beat"></button>
  <div class="dent waveform" id="wave"></div><button type="button" class="dent key pill goal" id="play"></button>
  <div class="panes" id="split" style="height:120px"><div><p>左</p></div><div><div class="toolbar" id="tools"></div></div></div>
  <div class="dent groove cards" id="cards"></div>
  <div class="dent chart" id="chart"></div>
  <div class="mini" id="mini"><button type="button" class="dent key">適用</button><label class="sw"><input class="vh" type="checkbox" role="switch"><span class="dent chan"><i></i></span>影</label></div>
</main></html>`;

// 部品を初期化する。再読み込みしたときにも使う
async function start(page) {
  for (const content of scripts) await page.addScriptTag({ content });
  await page.evaluate(() => {
    const P = PlasticUI;
    const icon = '<path d="M4 12h16"/>';
    window.$ = (id) => document.getElementById(id);
    window.log = [];
    const note =
      (name) =>
      (...values) =>
        log.push([name, ...values]);
    window.parts = {
      wide: P.number($("wide"), {
        label: "幅",
        unit: "px",
        min: 1,
        max: 4096,
        value: 640,
        input: note("wide"),
      }),
      angle: P.number($("angle"), { label: "角度", unit: "°", max: 359, value: 350, loop: true }),
      font: P.combo($("font"), {
        label: "楽器",
        groups: [
          ["鍵盤", ["ピアノ", ["電子ピアノ", "でんしぴあの"]]],
          ["弦", ["ギター", ["琴", "こと"], ...Array.from({ length: 30 }, (_, i) => `弦 ${i}`)]],
        ],
        pick: note("font"),
      }),
      paint: P.color($("paint"), { value: "#49e0b2", input: note("paint") }),
      when: P.datetime($("when"), { value: new Date(2027, 0, 31, 9, 5) }),
      list: P.table($("list"), {
        label: "買い物",
        remember: "list",
        columns: [
          { key: "name", label: "品名", edit: true },
          { key: "count", label: "数", edit: true, max: 99 },
          { key: "price", label: "単価", edit: true, minor: true },
          { key: "sum", label: "金額", value: (row) => row.count * row.price },
        ],
        rows: [
          { name: "りんご", count: 3, price: 160 },
          { name: "<b>牛乳</b>", count: 1, price: 248 },
          { name: "豆", count: 1, price: 980 },
        ],
        change: (row, key) => log.push(["list", row[key]]),
      }),
      code: P.code($("code"), { value: "a\nb\nc", base: "a\nx\nc", change: note("code") }),
      art: P.shapes($("art"), {
        items: [
          { kind: "rect", x: 160, y: 200, w: 120, h: 80, color: "#70b7fa" },
          { kind: "oval", x: 420, y: 120, w: 100, h: 100, color: "#ffc93c" },
        ],
      }),
      beats: P.beats($("beats"), {
        rows: [
          ["ド", 523],
          ["ラ", 440],
        ],
        step: 60,
        button: $("beat"),
      }),
      wave: P.waveform($("wave"), {
        length: 10,
        bars: [0.2, 0.8, 0.5, 0.3],
        load: (ac) => ac.createBuffer(1, 22050 * 10, 22050),
        button: $("play"),
        change: (seconds) => (window.seconds = seconds),
      }),
      split: P.panes($("split")),
      tools: P.toolbar($("tools"), {
        tools: ["反転", "白黒", "明るく", "ぼかす", "切り抜き"].map((name) => ({ name, icon })),
        change: note("tools"),
      }),
      cards: P.cards($("cards"), { items: ["回数", "時間"], pick: note("cards") }),
      chart: P.chart($("chart"), { pick: note("chart") }),
    };
    parts.cards.show([{ words: "1,234", unit: " 回", rate: 5 }, { words: "00:03:08" }]);
    parts.chart.show({ values: [10, 40, 25, 30], axis: ["月", "火", "水", "木"] });
    P.snippet($("show"));
    P.init();
    window.first = log.splice(0);
  });
}
const check = browserTests({ html: pageHtml, start });

const log = (page) => page.evaluate(() => log.splice(0));
async function drag(page, selector, dx, dy, { from = [0.5, 0.5], steps = 12 } = {}) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  const area = await page.locator(selector).first().boundingBox();
  const [x, y] = [area.x + area.width * from[0], area.y + area.height * from[1]];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(120);
  await page.mouse.up();
  await page.waitForTimeout(400);
}

check("数値入力: 計算式・上下の矢印キー・範囲・不正な入力", async (page) => {
  const input = page.locator("#wide input");
  const type = async (words) => {
    await input.focus();
    await input.fill(words);
    await page.keyboard.press("Enter");
    return page.evaluate(() => parts.wide.value);
  };
  assert.equal(await type("320*2+10"), 650);
  assert.equal(await type("（１２＋３）×２"), 30);
  assert.equal(await type("1,200px"), 1200);
  assert.equal(await type("99999"), 4096);
  assert.equal(await type("あいう"), 4096);
  assert.equal(await input.inputValue(), "4096");
  await type("100");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowUp");
  assert.equal(await page.evaluate(() => parts.wide.value), 111);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => parts.wide.value), 100);
});
check("数値入力: ドラッグ・長押し・上限から下限への循環", async (page) => {
  await drag(page, "#wide label", 60, 0);
  const pulled = await page.evaluate(() => parts.wide.value);
  assert.ok(pulled > 660 && pulled < 780, `${pulled}`);
  assert.equal(await page.evaluate(() => document.activeElement.localName), "body");
  await page.locator("#angle .nudge").last().click({ delay: 900 });
  const turned = await page.evaluate(() => parts.angle.value);
  assert.ok(turned < 20 || turned > 352, `${turned}`);
  await page.locator("#wide label").click();
  assert.ok(await page.evaluate(() => $("wide").contains(document.activeElement)));
});
check("検索できる選択肢: 入力で絞り込み、キーボードで選択できる", async (page) => {
  await page.locator("#font > .key").click();
  await page.waitForTimeout(300);
  await page.keyboard.type("こと");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  assert.deepEqual(await log(page), [["font", 3]]);
  assert.equal(await page.locator("#font > .key").getAttribute("aria-label"), "楽器：琴");
  assert.equal(
    await page.locator("#font > .key").evaluate((el) => el === document.activeElement),
    true,
  );
  await page.locator("#font > .key").click();
  await page.keyboard.type("デンシ"); // カタカナでも、読みで見つかる
  assert.equal(await page.locator("#font [role=option]:not([hidden])").count(), 1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  assert.equal(await page.locator("#font .combo-box").isVisible(), false);
  assert.deepEqual(await log(page), []);
});
check("検索できる選択肢: 画面からはみ出さず、下が狭いときは上に開く", async (page) => {
  await page.evaluate(() => {
    document.body.style.padding = "900px 16px";
    scrollTo(0, $("font").getBoundingClientRect().bottom + scrollY - innerHeight + 60);
  });
  await page.locator("#font > .key").click();
  await page.waitForTimeout(300);
  const area = await page.locator("#font .combo-box").boundingBox();
  assert.ok(area.y >= 0 && area.y + area.height <= 760, JSON.stringify(area));
  assert.ok(await page.locator("#font .combo-box.up").count());
});
check("カラーピッカー: カラーコードの入力・ドラッグ・元の色に戻す", async (page) => {
  await page.locator("#paint [type=text]").fill("#f00");
  assert.deepEqual((await log(page)).at(-1), ["paint", "#ff0000"]);
  await drag(page, "#paint .color-map", -400, 400);
  assert.equal(await page.evaluate(() => parts.paint.value), "#000000");
  await page.locator("#paint .color-old").click();
  assert.equal(await page.evaluate(() => parts.paint.value), "#49e0b2");
  // 灰色を経由しても、色相は変わらない
  await page.locator("#paint [aria-label=鮮やかさ]").fill("0");
  await page.locator("#paint [aria-label=鮮やかさ]").fill("100");
  assert.match(await page.evaluate(() => parts.paint.value), /^#00/);
});
check("日時: 連続入力・存在しない日付・カレンダーでの選択", async (page) => {
  const words = () =>
    page.evaluate(() => [...$("when").querySelectorAll("input")].map((el) => el.value).join(" "));
  await page.locator("#when input").first().click();
  await page.keyboard.type("202702"); // 1 月 31 日から 2 月へ
  assert.equal(await words(), "2027 02 28 09 05");
  await page.keyboard.type("03187"); // 7 から始まる時刻はないので、すぐに確定する
  assert.equal(await words(), "2027 02 03 18 07");
  await page.locator("#when .nudge").click();
  await page.waitForTimeout(400);
  const area = await page.locator(".datetime-box").boundingBox();
  assert.ok(area.y >= 0 && area.y + area.height <= 760);
  await page.locator(".datetime-box .days button", { hasText: /^14$/ }).click();
  await page.locator(".datetime-box .wheel").first().focus();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(200);
  await page.locator(".datetime-box .goal").click();
  await page.waitForTimeout(400);
  assert.match(await words(), /^2027 02 14 (17|19) 07$/);
  assert.equal(await page.locator(".datetime-box").isVisible(), false);
});
check("表: 並べ替え・編集・文字列を HTML として扱わない", async (page) => {
  const names = () => page.evaluate(() => parts.list.rows.map((row) => row.name).join());
  assert.equal(await page.locator("#list b").count(), 0);
  await page.locator("#list [role=columnheader] button").last().click();
  await page.waitForTimeout(400);
  assert.equal(await names(), "豆,りんご,<b>牛乳</b>");
  assert.equal(
    await page.locator("#list [role=columnheader]").last().getAttribute("aria-sort"),
    "descending",
  );
  // 編集すると、計算した金額が変わり、並び順も変わる
  const cell = page.locator("#list [role=row].sel [role=gridcell]").nth(1);
  await cell.click();
  await cell.click();
  await page.keyboard.type("10*2");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  assert.deepEqual(await log(page), [["list", 20]]);
  assert.equal(await names(), "りんご,豆,<b>牛乳</b>");
  // 上から順に読み上げる
  const order = await page
    .locator("#list .table-body [role=row] [role=gridcell]:first-child")
    .allTextContents();
  assert.deepEqual(order, ["りんご", "豆", "<b>牛乳</b>"]);
});
check("表: 並び順は、次に開いたときも保持する", async (page) => {
  await page.locator("#list [role=columnheader] button").last().click();
  await page.waitForTimeout(400);
  await page.reload();
  await start(page);
  assert.equal(
    await page.evaluate(() => parts.list.rows.map((row) => row.name).join()),
    "豆,りんご,<b>牛乳</b>",
  );
});
check("折りたたみ: 最初は開いていて、長い内容も切れない。開閉の状態を保存する", async (page) => {
  const height = () => page.evaluate(() => $("more").offsetHeight);
  const open = 48 + 900 + 32;
  assert.equal(await height(), open, "最初は開いている");
  await page.locator("#more button").click();
  await page.waitForTimeout(500);
  assert.equal(await height(), 48);
  await page.reload();
  await start(page);
  await page.waitForTimeout(200);
  assert.equal(await height(), 48, "閉じた状態を、次に開いたときも保持する");
  await page.locator("#more button").click();
  await page.waitForTimeout(500);
  assert.equal(await height(), open);
  await page.locator("#more button").click();
  await page.waitForTimeout(500);
  assert.equal(await height(), 48);
  assert.equal(await page.locator("#more > div").getAttribute("hidden"), "until-found");
});
check("お知らせ: 1 件だけ表示・文字列を HTML として扱わない・スワイプで閉じる", async (page) => {
  const shown = () => page.locator(".notice.on").count();
  const show = () =>
    page.evaluate(() =>
      PlasticUI.notice.show({ words: "<i>失敗</i>", label: "再試行", go: () => log.push(["go"]) }),
    );
  await show();
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".notice").count(), 1);
  assert.equal(await page.locator(".notice p").textContent(), "<i>失敗</i>");
  await page.locator(".notice .pill").click();
  await page.waitForTimeout(300);
  assert.deepEqual([await log(page), await shown()], [[["go"]], 0]);
  await show();
  await page.waitForTimeout(300);
  await drag(page, ".notice p", 260, 0);
  await page.waitForTimeout(200);
  assert.equal(await shown(), 0);
});
check("コードブロック: シンタックスハイライトが付き、コピーに行番号を含めない", async (page) => {
  assert.equal(
    await page
      .locator("#show .code-nums")
      .textContent()
      .then((s) => s.replace(/\D/g, "")),
    "123",
  );
  assert.equal(await page.locator("#show .k").first().textContent(), "const");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (words) => log.push(["copy", words]) },
    });
  });
  await page.locator("#show .copy").click();
  await page.waitForTimeout(300);
  assert.deepEqual(await log(page), [["copy", '// 数\nconst a = 1;\nsay("海");']]);
});
check("コードエディター: 変更した行・インデント・行番号の位置", async (page) => {
  assert.deepEqual(await page.evaluate(() => first[0]), ["code", { add: 1, cut: 1 }]);
  const changed = () =>
    page.evaluate(() =>
      [...$("code").querySelectorAll(".changed")].map((el) => el.textContent).join(),
    );
  assert.equal(await changed(), "2");
  const input = page.locator("#code textarea");
  await input.focus();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" {");
  await page.keyboard.press("Enter");
  await page.keyboard.type("d");
  assert.equal(await input.inputValue(), "a\nb\nc {\n  d");
  assert.equal(await changed(), "2,3,4");
  for (let i = 0; i < 20; i++) await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const far = await page.evaluate(() => {
    const tile = $("code").querySelector(".tile").getBoundingClientRect();
    const number = $("code").querySelector(".code-lines").lastElementChild.getBoundingClientRect();
    const box = $("code").getBoundingClientRect();
    return [tile.top - number.top, number.bottom < box.bottom];
  });
  assert.ok(Math.abs(far[0]) < 0.5 && far[1], JSON.stringify(far));
});
check("コピー: ブロック内の右上にあり、押すとコピーする", async (page) => {
  const [box, button] = await Promise.all(
    ["#code", "#code .copy"].map((selector) => page.locator(selector).boundingBox()),
  );
  assert.equal(Math.round(box.x + box.width - button.x - button.width), 3);
  assert.equal(Math.round(button.y - box.y), 3);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (words) => log.push(["copy", words]) },
    });
  });
  await page.locator("#code .copy").click();
  await page.waitForTimeout(300);
  assert.deepEqual(await log(page), [["copy", "a\nb\nc"]]);
});
check("図形の編集: 移動・整列・拡大縮小・複数選択・元に戻す", async (page) => {
  const items = () => page.evaluate(() => parts.art.items);
  const scale = await page.evaluate(() => $("art").clientWidth / 640);
  await drag(page, "#art [data-shape='0']", 0, -78 * scale);
  let [a, b] = await items();
  assert.equal(a.y, b.y, "中央同士がそろう"); // 122 までドラッグすると、120 に吸い付く
  await drag(page, "#art [data-grip='1,1']", 40 * scale, 30 * scale);
  [a] = await items();
  assert.ok(Math.abs(a.w - 160) < 1 && Math.abs(a.h - 110) < 1, JSON.stringify(a));
  const area = await page.locator("#art").boundingBox();
  await page.mouse.move(area.x + 5, area.y + 5);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width - 10, area.y + area.height - 10, { steps: 8 });
  await page.mouse.up();
  assert.equal(await page.locator("#art [aria-pressed=true]").count(), 2);
  await page.evaluate(() => parts.art.remove());
  assert.equal((await items()).length, 0);
  for (let i = 0; i < 3; i++) await page.evaluate(() => parts.art.undo());
  [a, b] = await items();
  assert.deepEqual([a.y, a.w, b.x], [200, 120, 420]);
});
check("図形の編集: キーボードだけで操作できる", async (page) => {
  await page.locator("#beat").focus();
  await page.keyboard.press("Shift+Tab"); // ステップシーケンサーのマス目
  await page.keyboard.press("Shift+Tab"); // 2 つ目の図形
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const [, b] = await page.evaluate(() => parts.art.items);
  assert.deepEqual([b.x, b.y], [421, 130]);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+d");
  assert.equal((await page.evaluate(() => parts.art.items))[1].y, 120);
});
check("ステップシーケンサー: なぞって入力・再生・消去", async (page) => {
  await drag(page, "#beats", 340, 0, { from: [0.03, 0.25] });
  assert.equal(await page.evaluate(() => parts.beats.on.length), 8);
  await page.locator("#beat").click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator("#beat").getAttribute("aria-label"), "停止");
  assert.ok(await page.evaluate(() => +$("beats").style.getPropertyValue("--at") > 0));
  await page.locator("#beat").click();
  await page.evaluate(() => parts.beats.clear());
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => parts.beats.on.length), 0);
});
check("波形: 押した位置から再生し、停止する", async (page) => {
  const area = await page.locator("#wave").boundingBox();
  await page.locator("#wave").click({ position: { x: area.width / 2, y: 40 } });
  assert.ok(Math.abs((await page.evaluate(() => seconds)) - 5) < 0.1);
  await page.locator("#play").click();
  await page.waitForTimeout(500);
  await page.locator("#play").click();
  const stopped = await page.evaluate(() => seconds);
  assert.ok(stopped > 5.1 && stopped < 6, `${stopped}`);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => seconds), stopped);
  assert.match(await page.locator("#wave input").getAttribute("aria-valuetext"), /^00:00:05$/);
});
check("分割パネルとツールバー: 閉じる・戻す・入りきらないツールを「…」にまとめる", async (page) => {
  const value = () => page.evaluate(() => parts.split.value);
  const inside = () => page.locator("#tools .ico:not(.off)").count();
  const first = await inside();
  assert.ok(first < 5 && first > 0);
  await page.locator("#tools > .key").click();
  await page.waitForTimeout(300);
  await page.locator("#tools [role=menuitemcheckbox]").last().click();
  await page.waitForTimeout(400);
  assert.deepEqual(await log(page), [["tools", 4, true]]);
  await drag(page, "#split .panes-bar", -200, 0);
  assert.equal(await value(), 0);
  assert.equal(await page.evaluate(() => $("split").firstElementChild.inert), true);
  assert.ok((await inside()) > first);
  await page.locator("#split .panes-bar").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  assert.ok((await value()) > 0.25);
});
check("数字カードとグラフ: 選択・ドラッグ・読み上げ", async (page) => {
  assert.equal(
    await page.locator("#cards input").first().getAttribute("aria-label"),
    "回数、1,234 回、前より5 %増加",
  );
  await page.locator("#cards label").last().click();
  assert.deepEqual((await log(page))[0].slice(0, 2), ["cards", 1]);
  await drag(page, "#chart", 200, 0, { from: [0.1, 0.5] });
  assert.deepEqual([...new Set((await log(page)).map(([, i]) => i))], [0, 1, 2]);
  assert.equal(await page.locator("#chart input").getAttribute("aria-valuetext"), "水 25");
  // 目盛りは 0 から始まる。棒に触れている間だけ、近くに値を表示する
  assert.deepEqual(await page.locator("#chart .chart-lines span").allTextContents(), [
    "0",
    "20",
    "40",
  ]);
  await page.locator("#chart").hover({ position: { x: 70, y: 100 } });
  await page.waitForTimeout(200);
  assert.equal(await page.locator("#chart .chart-tip.on").textContent(), "10");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(200);
  assert.equal(await page.locator("#chart .chart-tip.on").count(), 0);
  // データの件数が変わっても、最後の棒を選択する
  await page.evaluate(() => parts.chart.show({ values: [1, 2] }));
  assert.equal(await page.evaluate(() => parts.chart.at), 1);
});
check("コンパクト版: マウスでは高さ 32px、スイッチの移動量も合う", async (page) => {
  const height = () => page.locator("#mini .key").evaluate((el) => el.offsetHeight);
  await page.evaluate(() => $("mini").classList.add("small"));
  assert.equal(await height(), 32);
  await drag(page, "#mini .chan", 25, 0, { from: [0.25, 0.5] });
  assert.equal(await page.locator("#mini input").isChecked(), true);
  const gap = await page.locator("#mini .chan").evaluate((el) => {
    const chip = el.firstElementChild.getBoundingClientRect();
    return Math.round(el.getBoundingClientRect().right - chip.right);
  });
  assert.equal(gap, 3);
});
check(
  "タッチ端末: コンパクト版も高さ 48px、入力欄の文字は 16px",
  async (page) => {
    assert.equal(await page.locator("#mini .key").evaluate((el) => el.offsetHeight), 48);
    for (const selector of ["#wide input", "#code textarea", "#list .table-body"]) {
      const size = await page.locator(selector).evaluate((el) => getComputedStyle(el).fontSize);
      assert.equal(size, "16px", selector);
    }
    await page.locator("#font > .key").tap();
    await page.waitForTimeout(300);
    assert.notEqual(await page.evaluate(() => document.activeElement.localName), "input");
  },
  { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true },
);
