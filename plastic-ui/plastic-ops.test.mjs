// plastic-ops.js と plastic-ops.css（plastic-ui に追加で読み込む部品）を、ブラウザーで動かしてテストする。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browserTests } from "../scripts/browser.mjs";

const read = (name) => readFileSync(new URL(`./${name}`, import.meta.url), "utf8");
const scripts = ["plastic-ui.js", "plastic-ops.js"].map(read);
const style = read("plastic-ui.css") + read("plastic-ops.css");
const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16"/></svg>';
const box = (name, off = "") =>
  `<label class="ck"><input class="vh" type="checkbox"${off}><span class="dent key sq"></span>${name}</label>`;
const row = (name) =>
  `<li><button type="button" class="handle" aria-label="${name}を移動">${icon}</button>${name}</li>`;

const pageHtml = `<!DOCTYPE html><html lang="ja" class="one"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${style}</style>
<style>body{margin:16px;font:16px/1.5 sans-serif;background:#f9f7f9} main{display:grid;gap:24px;width:320px;justify-items:start}
.menu,.field,.password,.tags,.sort,.swipe,.slide,.refresh{width:100%} .slab{height:200px}</style>
<main>
  <button type="button" class="dent key pill goal" id="send">送信</button>
  <div class="skel" id="rows"></div>
  <div class="dent refresh" id="pull"><div class="slab">内容</div></div>
  <div class="getter" id="get"><button type="button" class="dent key" aria-label="ダウンロード"></button></div>
  <div class="dent field" id="memo"><input type="text" aria-label="メモ"></div>
  <div class="menu" id="order"></div>
  <div class="checks" id="all">${box("全部").replace("ck", "ck whole")}<div class="kids">${box("写真", " checked")}${box("動画")}</div></div>
  <label class="ico flip"><input class="vh" type="checkbox" role="switch" id="fav" aria-label="お気に入り" checked><span class="dent key sq" id="favKey">${icon}</span></label>
  <div class="calendar" id="date"></div>
  <div class="password" id="pass"><div class="dent field"><input type="password" aria-label="パスワード"></div></div>
  <div class="dent digits" id="code"></div>
  <div class="dent field" id="find"><input type="text" inputmode="search" aria-label="検索" placeholder="例: うみ"></div>
  <div class="dent field" id="mail"><input type="text" aria-label="メール"></div><p class="hint" id="hint" role="status"></p>
  <div class="dent tags" id="tags"><input type="text" aria-label="タグ"></div>
  <ul class="dent sort" id="sort">${["一", "二", "三", "四"].map(row).join("")}</ul>
  <div class="dent swipe" id="line"><button type="button" class="fix" aria-label="固定">${icon}</button><button type="button" class="bin" aria-label="削除">${icon}</button><div class="line">海の写真</div></div>
  <div class="dent slide" id="slide"><span>注文</span></div>
  <div class="knob" id="knob" aria-label="音量"></div>
  <button type="button" class="dent key pill" id="erase">削除</button>
  <div class="pages" id="pages"><div>1</div><div>2</div><div>3</div></div><div class="dent pager" id="pager"></div>
  <div class="stepper" id="steps"></div>
</main>
<dialog class="board dialog" id="ask" aria-label="削除しますか?"><button type="button" class="dent key pill" id="keep">キャンセル</button></dialog></html>`;

async function start(page) {
  for (const content of scripts) await page.addScriptTag({ content });
  await page.evaluate(() => {
    const P = PlasticUI;
    const later = (ms, value) => new Promise((go) => setTimeout(go, ms, value));
    window.$ = (id) => document.getElementById(id);
    window.number = (id, name) => +$(id).style.getPropertyValue(name);
    window.log = [];
    const note =
      (name) =>
      (...values) =>
        log.push([name, ...values]);
    window.parts = {
      send: P.work($("send")),
      rows: P.skeleton($("rows")),
      pull: P.refresh($("pull"), { load: () => (note("load")(), later(300)) }),
      get: P.getter($("get"), { start: note("start"), stop: note("stop"), end: note("end") }),
      memo: P.autosave($("memo"), {
        delay: 200,
        save: (value) => (note("save")(value), later(200)),
      }),
      order: P.menu($("order"), {
        label: "並び順",
        items: ["新しい順", "古い順", "名前順"],
        pick: note("menu"),
      }),
      date: P.calendar($("date"), {
        value: new Date(2026, 11, 21),
        today: new Date(2026, 11, 30),
        pick: (day) => log.push(["date", day.getMonth() + 1, day.getDate()]),
      }),
      code: P.digits($("code"), {
        n: 4,
        check: (value) => later(100, value === "1234"),
        done: note("code"),
      }),
      mail: P.validate($("mail"), {
        hint: $("hint"),
        test: (value) => (!value || value.includes("@") ? "" : "@ を入力してください"),
      }),
      tags: P.tags($("tags"), { value: ["海"] }),
      sort: P.sort($("sort"), { move: (order) => log.push(["sort", order.join()]) }),
      line: P.swipe($("line"), { fix: note("fix"), remove: note("remove") }),
      slide: P.slide($("slide"), { done: note("slide") }),
      knob: P.knob($("knob"), { value: 5, input: note("knob") }),
      ask: P.dialog($("ask"), { from: $("erase") }),
      pages: P.pages($("pages"), { pager: $("pager"), pick: note("page") }),
      steps: P.stepper($("steps"), { items: ["受付", "発送", "到着"] }),
    };
    P.search($("find"), { find: note("find") });
    P.keys([{ key: "z", name: "元に戻す", run: note("undo") }]);
    $("keep").onclick = () => parts.ask.close();
    P.init();
  });
}
const check = browserTests({ html: pageHtml, start });

const log = (page) => page.evaluate(() => log.splice(0));
async function drag(page, selector, dx, dy, { from = [0.5, 0.5], steps = 12, rest = 120 } = {}) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const area = await page.locator(selector).boundingBox();
  const [x, y] = [area.x + area.width * from[0], area.y + area.height * from[1]];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(rest);
  await page.mouse.up();
  await page.waitForTimeout(400);
}

check("ボタンの処理中・失敗・完了で、大きさが変わらない", async (page) => {
  const size = () => page.evaluate(() => [$("send").offsetWidth, $("send").offsetHeight].join());
  const first = await size();
  await page.evaluate(() => parts.send.start("送信しています"));
  await page.waitForTimeout(600);
  assert.equal(await size(), first);
  assert.ok(await page.evaluate(() => parts.send.busy && $("send").ariaBusy === "true"));
  await page.evaluate(() => parts.send.fail("送信できませんでした"));
  await page.waitForTimeout(600);
  assert.equal(await size(), first);
  assert.equal(await page.getAttribute("#send", "aria-label"), "送信を再試行");
  await page.evaluate(() => {
    parts.send.start("送信しています");
    parts.send.done("送信しました");
  });
  await page.waitForTimeout(700);
  assert.equal(await size(), first);
  assert.equal(await page.evaluate(() => number("send", "--d")), 1);
});
check("一覧の読み込み: 内容を表示しても、行の高さが変わらない", async (page) => {
  const height = () => page.evaluate(() => $("rows").offsetHeight);
  const first = await height();
  await page.evaluate(() =>
    parts.rows.show([
      { icon: "", title: "設計メモ", note: "今日" },
      { icon: "", title: "<b>灯台</b>", note: "きのう" },
      { icon: "", title: "買い物", note: "28 日" },
    ]),
  );
  await page.waitForTimeout(600);
  assert.equal(await height(), first);
  assert.ok(await page.evaluate(() => !$("rows").classList.contains("loading")));
  assert.match(await page.textContent("#rows"), /<b>灯台<\/b>/, "題名を HTML として扱わない");
});
check("引っ張って更新: 十分に引いたときだけ始まり、終わると元に戻る", async (page) => {
  await drag(page, "#pull", 0, 40, { from: [0.5, 0.2] });
  assert.deepEqual(await log(page), []);
  await drag(page, "#pull", 0, 170, { from: [0.5, 0.2] });
  assert.deepEqual(await log(page), [["load"]]);
  await page.waitForTimeout(900);
  assert.ok(await page.evaluate(() => !$("pull").classList.contains("loading")));
  await page.evaluate(() => parts.pull.run());
  await page.waitForTimeout(100);
  assert.deepEqual(await log(page), [["load"]], "ボタンからも更新できる");
});
check("中断できる読み込み: もう一度押すとキャンセルし、1 まで進むと完了する", async (page) => {
  await page.click("#get button");
  await page.evaluate(() => parts.get.set(0.4));
  await page.waitForTimeout(400);
  await page.click("#get button");
  await page.waitForTimeout(400);
  assert.deepEqual(await log(page), [["start"], ["stop"]]);
  assert.equal(await page.getAttribute("#get", "data-state"), "ready");
  await page.click("#get button");
  await page.evaluate(() => parts.get.set(1));
  await page.waitForTimeout(700);
  assert.deepEqual(await log(page), [["start"], ["end"]]);
  assert.equal(await page.getAttribute("#get", "data-state"), "done");
});
check("下書きの保存: 入力が止まってから 1 回だけ保存する", async (page) => {
  await page.click("#memo input");
  await page.keyboard.type("umi", { delay: 40 });
  assert.deepEqual(await log(page), []);
  await page.waitForTimeout(300);
  assert.deepEqual(await log(page), [["save", "umi"]]);
  assert.ok(await page.evaluate(() => $("memo").classList.contains("saving")));
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => !$("memo").classList.contains("saving")));
});
check("メニュー: ドラッグでもキーボードでも選べる。Esc では変わらない", async (page) => {
  await page.focus("#order button");
  for (const key of ["Enter", "ArrowDown", "Enter"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(200);
  }
  assert.equal(await page.textContent("#order .lb"), "古い順");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  assert.equal(await page.textContent("#order .lb"), "古い順");
  assert.equal(await page.getAttribute("#order button", "aria-expanded"), "false");
  assert.ok(await page.evaluate(() => $("order").contains(document.activeElement)));
  await drag(page, "#order button", 0, 48);
  assert.equal(await page.textContent("#order .lb"), "名前順");
});
check("親子のチェックボックス: 一部だけ選択すると中間の状態になる", async (page) => {
  const state = () =>
    page.evaluate(() =>
      [...$("all").querySelectorAll("input")].map((i) => (i.indeterminate ? "一部" : i.checked)),
    );
  assert.deepEqual(await state(), ["一部", true, false]);
  await page.click("#all .whole .key");
  await page.waitForTimeout(500);
  assert.deepEqual(await state(), [true, true, true]);
  await page.click("#all .kids label:nth-child(1) .key");
  assert.deepEqual(await state(), ["一部", false, true]);
});
check("アイコンの切り替え: 無効な間はオフになり、有効にするとオンに戻る", async (page) => {
  const lock = async (why) => {
    await page.evaluate((why) => (PlasticUI.lock($("fav"), why), PlasticUI.sync()), why);
    await page.waitForTimeout(300);
    return page.evaluate(() => number("favKey", "--p"));
  };
  assert.equal(await lock("先に写真を選んでください"), 0);
  assert.equal(await lock(""), 1);
});
check("日付: 矢印キーで月をまたいで移動し、Enter で確定する", async (page) => {
  await page.focus('#date [tabindex="0"]');
  for (const key of ["ArrowDown", "ArrowDown", "Enter"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
  }
  assert.deepEqual(await log(page), [["date", 1, 4]]);
  assert.match(await page.textContent("#date .month b"), /2027年1月/);
  assert.equal(await page.locator('#date [aria-pressed="true"]').count(), 1);
});
check(
  "検索: 入力中は更新せず、Enter か右のボタンで検索する。× は入力があるときだけ表示する",
  async (page) => {
    const clear = page.locator("#find .clear");
    assert.equal(await clear.isVisible(), false);
    await page.focus("#find input");
    await page.keyboard.type("うみ");
    await page.waitForTimeout(300);
    assert.deepEqual(await log(page), []);
    assert.equal(await clear.isVisible(), true);
    await page.keyboard.press("Enter");
    await page.click(".search > .key");
    assert.deepEqual(await log(page), [
      ["find", "うみ"],
      ["find", "うみ"],
    ]);
    await clear.click();
    assert.deepEqual(await log(page), [["find", ""]]);
    assert.equal(await page.inputValue("#find input"), "");
  },
);
check(
  "キーボードショートカット: Ctrl と組み合わせる。入力欄ではブラウザーの動作を優先する。Ctrl+/ で一覧を開く",
  async (page) => {
    await page.keyboard.press("z");
    assert.deepEqual(await log(page), []);
    await page.keyboard.press("Control+z");
    assert.deepEqual(await log(page), [["undo"]]);
    await page.focus("#memo input");
    await page.keyboard.press("Control+z");
    assert.deepEqual(await log(page), []);
    await page.keyboard.press("Control+/");
    await page.waitForTimeout(400);
    assert.match(await page.locator(".keys[open]").innerText(), /元に戻す\s+Ctrl\+Z/);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    assert.equal(await page.locator(".keys[open]").count(), 0);
  },
);
check("パスワード: 目のボタンで表示と非表示を切り替える", async (page) => {
  const type = () => page.getAttribute("#pass .field input", "type");
  await page.click("#pass .eye");
  assert.equal(await type(), "text");
  await page.click("#pass .eye");
  assert.equal(await type(), "password");
});
check("確認コード: 全桁を入力すると自動で確認し、誤りのときは空に戻る", async (page) => {
  await page.focus("#code input");
  await page.keyboard.type("0000", { delay: 30 });
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => $("code").classList.contains("bad")));
  await page.waitForTimeout(1600);
  assert.equal(await page.inputValue("#code input"), "");
  await page.keyboard.type("1234", { delay: 30 });
  await page.waitForTimeout(900);
  assert.deepEqual(await log(page), [["code", "1234"]]);
});
check("入力エラー: フォーカスが外れたときだけ表示し、修正するとすぐに消える", async (page) => {
  const bad = () => page.evaluate(() => $("mail").classList.contains("bad"));
  await page.fill("#mail input", "umi");
  assert.equal(await bad(), false);
  const top = await page.evaluate(() => $("tags").offsetTop);
  await page.focus("#tags input");
  assert.equal(await bad(), true);
  assert.equal(await page.textContent("#hint"), "@ を入力してください");
  assert.equal(await page.evaluate(() => $("tags").offsetTop), top, "下の部品の位置が変わらない");
  await page.fill("#mail input", "umi@example.com");
  assert.equal(await bad(), false);
});
check(
  "タグの追加: Enter で追加し、重複は追加しない。空の欄で Backspace を 2 回押すと削除する",
  async (page) => {
    await page.focus("#tags input");
    for (const words of ["山", "海"]) {
      await page.keyboard.type(words);
      await page.keyboard.press("Enter");
    }
    assert.deepEqual(await page.evaluate(() => parts.tags.value), ["海", "山"]);
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => parts.tags.value), ["海"]);
  },
);
check("並べ替え: ドラッグでも矢印キーでも動かせる", async (page) => {
  await drag(page, "#sort li:nth-child(4) .handle", 0, -170);
  assert.equal(await page.evaluate(() => parts.sort.order.join()), "3,0,1,2");
  await page.focus("#sort li:nth-child(4) .handle");
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.evaluate(() => parts.sort.order.join()), "0,3,1,2");
});
check(
  "スワイプできる行: 少しずらすとボタンを表示し、大きくスワイプするかボタンの長押しで削除する",
  async (page) => {
    await drag(page, "#line .line", -90, 0);
    assert.equal(await page.evaluate(() => Math.round(number("line", "--x"))), -76);
    assert.deepEqual(await log(page), []);
    await page.click("#line .bin");
    await page.waitForTimeout(300);
    assert.deepEqual(await log(page), [], "削除は長押しだけ");
    await page.click("#line .bin", { delay: 1200 });
    await page.waitForTimeout(600);
    assert.deepEqual(await log(page), [["remove"]]);
    await page.evaluate(() => parts.line.back());
    await drag(page, "#line .line", -280, 0, { from: [0.95, 0.5] });
    await page.waitForTimeout(300);
    assert.deepEqual(await log(page), [["remove"]]);
  },
);
check("スライドして決定: 途中で離すと確定せず、端まで動かしたときだけ確定する", async (page) => {
  await page.click("#slide b");
  await drag(page, "#slide b", 150, 0);
  assert.deepEqual(await log(page), []);
  assert.equal(await page.evaluate(() => number("slide", "--v")), 0);
  await drag(page, "#slide b", 300, 0);
  assert.deepEqual(await log(page), [["slide"]]);
  await page.evaluate(() => parts.slide.reset());
  await page.waitForTimeout(400);
  await page.focus("#slide input");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  assert.deepEqual(await log(page), [], "キーボードでも、1 回では確定しない");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(400);
  assert.deepEqual(await log(page), [["slide"]]);
});
check("回転式のつまみ: ドラッグでも矢印キーでも、目盛りで止まる", async (page) => {
  const value = () => page.getAttribute("#knob", "aria-valuenow");
  await drag(page, "#knob", 50, 45, { from: [0.5, 0.12] });
  assert.ok(+(await value()) >= 7, await value());
  await page.focus("#knob");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowUp");
  assert.equal(await value(), "1");
});
check("確認ダイアログ: Esc で閉じ、フォーカスが元のボタンに戻る", async (page) => {
  for (const shut of [() => page.keyboard.press("Escape"), () => page.click("#keep")]) {
    await page.click("#erase");
    await page.waitForTimeout(350);
    assert.ok(await page.evaluate(() => $("ask").matches(":modal")));
    const gap = await page.evaluate(() => {
      const r = $("ask").getBoundingClientRect();
      return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2];
    });
    assert.ok(
      gap.every((v) => Math.abs(v) < 9),
      `画面の中央に表示する ${gap}`,
    );
    await shut();
    await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => [$("ask").open, document.activeElement.id]), [
      false,
      "erase",
    ]);
  }
});
check("ダイアログ内のみぞ: 開く途中でも、チップの大きさを正しく計算する", async (page) => {
  await page.evaluate(() => {
    const box = document.createElement("div");
    box.id = "order";
    box.className = "dent groove";
    box.innerHTML = '<button class="it">新しい順</button><button class="it">名前順</button>';
    $("ask").prepend(box);
    PlasticUI.groove(box);
  });
  await page.click("#erase");
  await page.waitForTimeout(400);
  const [chip, item] = await page.evaluate(() =>
    ["#order .slug", "#order .it"].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.width, r.height];
    }),
  );
  chip.forEach((v, i) => assert.ok(Math.abs(item[i] - 6 - v) < 2, `${chip} / ${item}`));
});
check(
  "ページ送りとステップ表示: 押した位置に移動し、現在の位置をスクリーンリーダーにも伝える",
  async (page) => {
    await page.click("#pager button:nth-of-type(3)");
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => parts.pages.at), 2);
    assert.equal(await page.locator("#pager [aria-current]").count(), 1);
    const first = await page.getAttribute("#steps", "aria-label");
    await page.evaluate(() => parts.steps.go(1));
    await page.waitForTimeout(300);
    assert.notEqual(await page.getAttribute("#steps", "aria-label"), first);
  },
);
check(
  "動きを減らす設定: 処理中も部品が移動しない",
  async (page) => {
    const steps = await page.evaluate(async () => {
      parts.send.start("送信しています");
      const seen = new Set();
      const from = performance.now();
      while (performance.now() - from < 600) {
        await new Promise(requestAnimationFrame);
        seen.add(getComputedStyle($("send"), "::before").left);
      }
      return seen.size;
    });
    assert.ok(steps <= 2, `${steps} か所`);
  },
  { reducedMotion: "reduce" },
);
check(
  "スマホ: 部品の上からでも、ページを縦にスクロールできる",
  async (page) => {
    const session = await page.context().newCDPSession(page);
    for (const id of ["order", "line", "pages"]) {
      await page.evaluate((id) => $(id).scrollIntoView({ block: "center" }), id);
      const area = await page.locator(`#${id}`).boundingBox();
      const from = await page.evaluate(() => scrollY);
      const [x, y] = [area.x + area.width / 2, area.y + area.height / 2];
      const touch = (type, points) =>
        session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
      await touch("touchStart", [{ x, y }]);
      for (let i = 1; i <= 10; i++) {
        await touch("touchMove", [{ x: x + i / 5, y: y + i * 14 }]);
        await page.waitForTimeout(16);
      }
      await touch("touchEnd", []);
      await page.waitForTimeout(200);
      assert.ok(from - (await page.evaluate(() => scrollY)) > 60, id);
    }
    assert.deepEqual(await log(page), []);
  },
  { viewport: { width: 375, height: 560 }, hasTouch: true, isMobile: true },
);
