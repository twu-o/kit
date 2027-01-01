// plastic-ui.js と plastic-ui.css をブラウザーで動かしてテストする。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browserTests } from "../scripts/browser.mjs";

const read = (name) => readFileSync(new URL(`./${name}`, import.meta.url), "utf8");
const [library, style] = [read("plastic-ui.js"), read("plastic-ui.css")];
const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16"/></svg>';
const radios = (name, items, at) =>
  items
    .map(
      (text, i) =>
        `<label><input class="vh" type="radio" name="${name}" value="${i}" ${i === at ? "checked" : ""}><span class="it">${text}</span></label>`,
    )
    .join("");

const pageHtml = `<!DOCTYPE html><html lang="ja" class="one"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${style}</style>
<style>body{margin:16px;font:16px/1.5 sans-serif;background:#f9f7f9} form{display:grid;gap:16px;width:320px} nav{display:block}
#orb{position:absolute;left:560px;top:200px} .tail{height:2400px} #long{width:120px}</style>
<header class="board appbar" id="bar"><a class="brand" href="#">Proto</a>${[
  ["snd", "音", ""],
  ["move", "動き", "checked"],
  ["room", "明るいテーマ", "checked"],
]
  .map(
    ([id, name, on]) =>
      `<label class="ico" id="${id}"><input class="vh" type="checkbox" role="switch" aria-label="${name}" ${on}><span class="dent key sq">${icon}</span></label>`,
  )
  .join(
    "",
  )}<button type="button" class="dent key sq" id="share" aria-label="リンクをコピー">${icon}</button></header>
<button type="button" class="dent key sq totop" id="top" aria-label="一番上へ">${icon}</button>
<form id="form">
  <button type="button" class="dent key pill goal" id="save">保存</button>
  <div class="dent groove" id="span" role="radiogroup" aria-label="期間">${radios("span", ["週", "月", "年"], 1)}</div>
  <div class="dent groove list" id="tune" role="radiogroup" aria-label="音">${radios("tune", ["木", "ベル", "波"], 0)}</div>
  <label class="sw" id="sw"><input class="vh" type="checkbox" role="switch"><span class="dent chan"><i></i></span>通知</label>
  <label class="ck" id="ck"><input class="vh" type="checkbox"><span class="dent key sq"></span>朝</label>
  <div class="dent fader mag" id="fader"><input type="range" min="0" max="100" value="60" aria-label="明るさ"></div>
  <div class="dent groove" id="nav" role="navigation" aria-label="行き先">${[
    "ホーム",
    "検索",
    "自分",
  ]
    .map((name) => `<button type="button" class="it" aria-label="${name}">${icon}</button>`)
    .join("")}</div>
  <div class="dent rail" id="rail" aria-label="景色"></div>
  <div class="hold"><button type="button" class="dent key deep" id="erase" aria-label="長押しで削除">${icon}</button></div>
  <button type="button" class="dent key" id="value">#49E0B2</button>
  <div id="long" tabindex="0">とても長くて、欄の中に入りきらない名前</div>
</form><div class="orb" id="orb"></div><div class="tail"></div></html>`;

// 部品を初期化する。再読み込みしたときにも使う
async function start(page) {
  await page.addScriptTag({ content: library });
  await page.evaluate(() => {
    window.$ = (id) => document.getElementById(id);
    window.number = (el, name) => +el.style.getPropertyValue(name);
    window.log = [];
    PlasticUI.groove($("nav"), { pick: (k) => log.push(["nav", k]) });
    PlasticUI.rail($("rail"), {
      items: ["うみ", "もり", "まち", "はな", "そら"],
      pick: (k) => log.push(["rail", k]),
    });
    PlasticUI.ring($("orb"), {
      items: [
        ["ペン", ["細い", "太い"]],
        ["消す", ["小", "中", "大"]],
        ["文字", ["見出し", "本文"]],
      ],
      pick: (value) => log.push(["ring", ...value]),
    });
    PlasticUI.hold($("erase").parentNode, {
      cancel: () => log.push(["cancel"]),
      done: () => log.push(["done"]),
    });
    PlasticUI.bar({
      box: $("bar"),
      top: $("top"),
      sound: $("snd"),
      still: $("move"),
      dim: $("room"),
      link: $("share"),
      url: () => "https://example.com/?q=海",
    });
    PlasticUI.init();
    PlasticUI.slip($("long"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (words) => log.push(["copy", words]) },
    });
    PlasticUI.copy($("value"));
  });
}
const check = browserTests({ html: pageHtml, start });

const log = (page) => page.evaluate(() => log);
async function drag(page, selector, dx, { steps = 12, wait = 16, rest = 100 } = {}) {
  const box = await page.locator(selector).boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x + (dx * i) / steps, y);
    await page.waitForTimeout(wait);
  }
  await page.waitForTimeout(rest);
  await page.mouse.up();
}
// チップが k 番目の項目に、隙間 3px で重なっているか
const seated = (page, id, k) =>
  page.evaluate(
    ([id, k]) => {
      const chip = $(id).querySelector(".slug").getBoundingClientRect();
      const item = $(id).querySelectorAll(".it")[k].getBoundingClientRect();
      const gaps = [chip.left - item.left, item.right - chip.right, chip.top - item.top];
      return gaps.every((gap) => Math.abs(gap - 3) < 1);
    },
    [id, k],
  );

check("1 つ選ぶ: 押した項目へチップが行き過ぎずに移動し、値も変わる", async (page) => {
  const xs = await page.evaluate(async () => {
    const [chip, xs] = [$("span").querySelector(".slug"), []];
    $("span").querySelectorAll("label")[2].click();
    const from = performance.now();
    while (performance.now() - from < 400) {
      await new Promise(requestAnimationFrame);
      xs.push(chip.getBoundingClientRect().left);
    }
    return xs;
  });
  xs.reduce((a, b) => (assert.ok(b >= a - 0.1, `戻った: ${a} → ${b}`), b));
  assert.ok(new Set(xs.map(Math.round)).size > 4, "移動の途中が表示される");
  assert.ok(await seated(page, "span", 2));
  assert.ok(await page.isChecked("[name=span][value='2']"));
});
check("1 つ選ぶ: ドラッグでも矢印キーでも選べる", async (page) => {
  await drag(page, "#span label:nth-of-type(2)", 100);
  await page.waitForTimeout(300);
  assert.ok(await page.isChecked("[name=span][value='2']"));
  await page.focus("[name=span][value='2']");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(300);
  assert.ok(await seated(page, "span", 1));
  await page.click("#tune label:nth-of-type(3)");
  await page.waitForTimeout(400);
  assert.ok(await seated(page, "tune", 2));
});
check("ナビゲーション: pick が呼ばれ、現在の項目がスクリーンリーダーにも伝わる", async (page) => {
  await page.click("#nav .it:nth-of-type(3)");
  await page.waitForTimeout(400);
  assert.deepEqual(await log(page), [["nav", 2]]);
  assert.equal(await page.getAttribute("#nav .it:nth-of-type(3)", "aria-current"), "page");
  assert.equal(await page.locator("#nav [aria-current]").count(), 1);
});
check("ツールチップは、ホバーしたときだけ表示する", async (page) => {
  assert.equal(await page.locator(".name.on").count(), 0);
  await page.hover("#nav .it:nth-of-type(2)");
  await page.waitForTimeout(700);
  assert.equal(await page.textContent(".name.on"), "検索");
});
check("スイッチ・チェックボックス: 押すとオンになり、無効な間はオフになる", async (page) => {
  await page.click("#sw");
  await page.click("#ck");
  await page.waitForTimeout(300);
  const state = () =>
    page.evaluate(() => [
      number($("sw").querySelector(".chan"), "--on"),
      number($("ck").querySelector(".key"), "--p"),
    ]);
  assert.deepEqual(await state(), [1, 1]);
  await page.evaluate(() => {
    $("sw").firstElementChild.disabled = true;
    PlasticUI.sync();
  });
  await page.waitForTimeout(300);
  assert.equal((await state())[0], 0);
});
check("スライダー: 25% ごとに吸い付き、無効な間は平らになる", async (page) => {
  const box = await page.locator("#fader").boundingBox();
  await page.mouse.click(box.x + 24 + (box.width - 48) * 0.27, box.y + 28);
  await page.waitForTimeout(400);
  assert.equal(await page.inputValue("#fader input"), "25");
  assert.equal(await page.evaluate(() => number($("fader"), "--v")), 0.25);
  await page.evaluate(() => {
    $("fader").firstElementChild.disabled = true;
    PlasticUI.sync();
  });
  assert.ok(await page.evaluate(() => $("fader").classList.contains("flat")));
});
check("横スクロール: スワイプすると先まで動き、必ず中央で止まる", async (page) => {
  await drag(page, "#rail", -150, { steps: 4, wait: 6, rest: 0 });
  await page.waitForTimeout(2600);
  const off = await page.evaluate(() => {
    const middle = (el) =>
      (([a, b]) => (a + b) / 2)([
        el.getBoundingClientRect().left,
        el.getBoundingClientRect().right,
      ]);
    return middle($("rail")) - middle($("rail").querySelector("[aria-selected=true]"));
  });
  assert.ok(Math.abs(off) < 1, `ずれ ${off}`);
  // 輪になっているので、1 周すると同じ位置に戻ることがある。1 つ送れば必ず変わる
  const count = (await log(page)).length;
  await page.focus("#rail");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(400);
  assert.equal((await log(page)).length, count + 1);
});
check("リング状のメニュー: 押したままドラッグし、外側で離すと確定する", async (page) => {
  const box = await page.locator("#orb .hub").boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const to = (r, a) =>
    page.mouse.move(x + r * Math.sin((a * Math.PI) / 180), y - r * Math.cos((a * Math.PI) / 180));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await to(70, 120);
  await page.waitForTimeout(400);
  await to(130, 120);
  await page.waitForTimeout(100);
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.deepEqual(await log(page), [["ring", 1, 1]]);
  assert.match(await page.textContent("#orb .hub"), /消す.*中/);
});
check("長押し: 短く押しただけでは確定せず、1024ms 押し続けたときだけ確定する", async (page) => {
  await page.click("#erase");
  await page.focus("#erase");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  assert.deepEqual(await log(page), [["cancel"], ["cancel"]]);
  await page.keyboard.down("Space");
  await page.waitForTimeout(1200);
  await page.keyboard.up("Space");
  assert.deepEqual((await log(page)).at(-1), ["done"]);
});
check("スライダーの数値: 直接入力でも矢印キーでも変更できる", async (page) => {
  const field = page.locator(".level input[type=text]");
  assert.equal(await field.inputValue(), "60");
  await field.fill("３０");
  await page.keyboard.press("Enter");
  assert.equal(await page.inputValue("#fader input"), "30");
  await field.press("ArrowUp");
  assert.equal(await page.inputValue("#fader input"), "31");
  await field.fill("999");
  await field.blur();
  assert.equal(await field.inputValue(), "100", "範囲内に収まる");
});
check(
  "無効な部品: 押しても動作せず、理由だけを表示する。キーボードでも確認できる",
  async (page) => {
    await page.evaluate(() => {
      $("save").onclick = () => log.push(["save"]);
      PlasticUI.lock($("save"), "先に写真を選んでください");
    });
    await page.click("#save", { force: true });
    await page.waitForTimeout(300);
    assert.equal(await page.textContent(".notice.on p"), "先に写真を選んでください");
    await page.focus("#save");
    assert.equal(await page.evaluate(() => document.activeElement.id), "save");
    await page.keyboard.press("Enter");
    assert.deepEqual(await log(page), []);
    await page.evaluate(() => PlasticUI.lock($("save"), ""));
    await page.click("#save");
    assert.deepEqual(await log(page), [["save"]]);
  },
);
check(
  "お知らせ: 操作の結果は自動で消え、それ以外は閉じるまで残って件数を表示する",
  async (page) => {
    const words = () => page.evaluate(() => document.querySelector(".notice.on")?.innerText ?? "");
    await page.evaluate(() => PlasticUI.notice.show({ words: "短い文", ms: 300 }));
    await page.waitForTimeout(200);
    assert.match(await words(), /短い文/);
    await page.waitForTimeout(600);
    assert.equal(await words(), "");
    await page.evaluate(() => {
      for (const words of ["一つ目", "二つ目"]) PlasticUI.notice.show({ words, stay: true });
      PlasticUI.notice.show({
        words: "つながりません",
        kind: "bad",
        label: "再試行",
        go: () => log.push(["again"]),
      });
    });
    await page.waitForTimeout(500);
    assert.match(await words(), /つながりません[^]*ほか2件[^]*再試行/);
    await page.click(".notice .pill");
    await page.waitForTimeout(400);
    assert.deepEqual(await log(page), [["again"]]);
    assert.match(await words(), /二つ目[^]*ほか1件/);
    for (let i = 0; i < 2; i++) await page.click(".notice .clear");
    await page.waitForTimeout(500);
    assert.equal(await words(), "");
  },
);
check("お知らせ: 「再試行」が付いていても同じ時間で消え、フォーカス中は消えない", async (page) => {
  const on = () => page.locator(".notice.on").count();
  const show = (more) =>
    page.evaluate(
      (more) => PlasticUI.notice.show({ words: "失敗", label: "再試行", go: () => {}, ...more }),
      more,
    );
  await show({}); // 3072 + 128 × 2 = 3328ms
  await page.waitForTimeout(2900);
  assert.equal(await on(), 1);
  await page.waitForTimeout(1000);
  assert.equal(await on(), 0);
  await show({ ms: 700 });
  await page.focus(".notice .pill");
  await page.waitForTimeout(1200);
  assert.equal(await on(), 1);
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForTimeout(2300);
  assert.equal(await on(), 0);
  await show({ stay: true });
  await page.waitForTimeout(3900);
  assert.equal(await on(), 1);
});
check("お知らせ: ホバー中は消えない", async (page) => {
  await page.evaluate(() => PlasticUI.notice.show({ words: "コピーしました", ms: 700 }));
  await page.hover(".notice p");
  await page.waitForTimeout(1200);
  assert.equal(await page.locator(".notice.on").count(), 1);
  await page.mouse.move(5, 300);
  await page.waitForTimeout(2300);
  assert.equal(await page.locator(".notice.on").count(), 0);
});
check("コピー: 値は押しても Enter でもコピーでき、リンクには現在の位置を含める", async (page) => {
  await page.click("#value");
  await page.focus("#value");
  await page.keyboard.press("Enter");
  await page.evaluate(() => scrollTo(0, 0)); // 上の帯を表示する
  await page.waitForTimeout(400);
  await page.click("#share");
  await page.waitForTimeout(200);
  assert.deepEqual(await log(page), [
    ["copy", "#49E0B2"],
    ["copy", "#49E0B2"],
    ["copy", "https://example.com/?q=海"],
  ]);
  assert.equal(await page.textContent(".notice.on p"), "リンクをコピーしました");
});
check(
  "上の帯: 下へスクロールすると隠れ、上へ戻すと表示する。「一番上へ」は下にいるときだけ表示する",
  async (page) => {
    const state = () =>
      page.evaluate(() => [$("bar").classList.contains("away"), $("top").classList.contains("on")]);
    const to = async (y) => {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(120);
    };
    assert.deepEqual(await state(), [false, false]);
    await to(900);
    assert.deepEqual(await state(), [true, true]);
    await to(880);
    assert.deepEqual(await state(), [false, true]);
    await page.click("#top");
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.deepEqual(await state(), [false, false]);
  },
);
check("音・動き・明暗: 変更した設定を保存し、次に開いたときも使う", async (page) => {
  const state = () =>
    page.evaluate(() => [
      PlasticUI.sound,
      PlasticUI.calm,
      document.documentElement.classList.contains("dim"),
      ...["snd", "move", "room"].map((id) => $(id).firstElementChild.checked),
    ]);
  assert.deepEqual(await state(), [false, false, false, false, true, true]);
  for (const id of ["snd", "move", "room"]) await page.click(`#${id}`);
  await page.waitForTimeout(500);
  assert.deepEqual(await state(), [true, true, true, true, false, false]);
  await page.reload();
  await start(page);
  await page.waitForTimeout(500);
  assert.deepEqual(await state(), [true, true, true, true, false, false]);
});
check(
  "長い文字列: 省略せず、続きがある側だけをぼかす。矢印キーでもスクロールできる",
  async (page) => {
    const sides = () =>
      page.evaluate(() => ["before", "after"].map((name) => $("long").classList.contains(name)));
    assert.deepEqual(await sides(), [false, true]);
    await page.focus("#long");
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    assert.deepEqual(await sides(), [true, false]);
  },
);
check("完了を表示しても、ボタンの大きさは変わらない", async (page) => {
  const before = await page.locator("#save").boundingBox();
  await page.evaluate(() => PlasticUI.done($("save"), "保存しました"));
  await page.waitForTimeout(300);
  assert.deepEqual(await page.locator("#save").boundingBox(), before);
  assert.equal(await page.evaluate(() => number($("save"), "--d")), 1);
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => number($("save"), "--d")), 0);
});
check(
  "動きを減らす設定では、移動の途中を表示しない",
  async (page) => {
    const steps = await page.evaluate(async () => {
      const [chip, xs] = [$("span").querySelector(".slug"), new Set()];
      $("span").querySelectorAll("label")[2].click();
      const from = performance.now();
      while (performance.now() - from < 300) {
        await new Promise(requestAnimationFrame);
        xs.add(Math.round(chip.getBoundingClientRect().left));
      }
      return xs.size;
    });
    assert.equal(steps, 1);
  },
  { reducedMotion: "reduce" },
);
check("ダークモードとグレーの配色: 文字とアイコンのコントラスト比が 4.5 以上", async (page) => {
  const low = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
    const light = (color) => {
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) =>
      (([x, y]) => (x + 0.05) / (y + 0.05))([light(a), light(b)].sort((p, q) => q - p));
    const pairs = [
      ["--ink", "--face"],
      ["--ink", "--well"],
      ["--ink", "--tile"],
      ["--ink", "--press"],
      ["--print", "--face"],
      ["--print", "--well"],
      ["--on-chip", "--chip"],
    ];
    const low = [];
    for (const dim of [false, true])
      for (const tone of ["one", "gray"]) {
        PlasticUI.dim(dim);
        PlasticUI.tone(tone);
        await new Promise((resolve) => setTimeout(resolve, 350));
        const css = getComputedStyle(document.documentElement);
        for (const [a, b] of pairs) {
          const value = ratio(css.getPropertyValue(a), css.getPropertyValue(b));
          if (value < 4.5)
            low.push(`${dim ? "暗い" : "明るい"}・${tone} ${a} / ${b} = ${value.toFixed(2)}`);
        }
      }
    return low;
  });
  assert.deepEqual(low, []);
});
check(
  "OS がダークモードのとき: 初期値は OS の設定に従い、利用者が選んだ後は変わらない",
  async (page) => {
    const dark = () => page.evaluate(() => document.documentElement.classList.contains("dim"));
    const set = async (colorScheme) => {
      await page.emulateMedia({ colorScheme });
      await page.waitForTimeout(500);
    };
    // 上の帯は、最初から OS の設定に合わせる。帯のないページで、"auto" を指定するまで変わらないことを確認する
    await page.goto("http://kit.test/");
    await page.addScriptTag({ content: library });
    await page.waitForTimeout(400);
    assert.equal(await dark(), false, "指定しなければライトモードのまま");
    assert.equal(await page.evaluate(() => PlasticUI.dim("auto")), true);
    await page.waitForTimeout(400);
    assert.equal(await dark(), true);
    await set("light");
    assert.equal(await dark(), false);
    await page.evaluate(() => PlasticUI.dim(true));
    await set("dark");
    await set("light");
    assert.equal(await dark(), true);
  },
  { colorScheme: "dark" },
);
check(
  "スマホの幅でも、タッチで選べる",
  async (page) => {
    await page.tap("#span label:nth-of-type(1)");
    await page.tap("#nav .it:nth-of-type(2)");
    await page.waitForTimeout(400);
    assert.ok(await seated(page, "span", 0));
    assert.ok(await seated(page, "nav", 1));
  },
  { viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: true },
);
