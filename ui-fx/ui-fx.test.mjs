// ui-fx.js をブラウザーで動かしてテストする。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browserTests } from "../scripts/browser.mjs";

const library = readFileSync(new URL("./ui-fx.js", import.meta.url), "utf8");
const phone = { viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true };

// 表示が崩れやすい条件を集めたページ: スクロールバー、親要素で指定したスタイル、変形したダイアログ
const pageHtml = `<!DOCTYPE html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box}
body{margin:0;min-height:3000px;font:16px/1.5 sans-serif;background:#fff}
#edge{position:absolute;left:calc(100% - 120px);top:100px;width:100px;height:40px;border:0;background:#fff}
#list{position:absolute;left:20px;top:200px;width:300px;display:flex;flex-direction:column;gap:12px}
#list .row{display:flex;justify-content:space-between;height:40px;padding:8px;background:#00f;color:#0f0;font-size:20px;letter-spacing:3px;border-bottom:4px solid #f00}
#list .row b{color:#ff0}
#panel{position:absolute;left:400px;top:200px;width:400px;height:280px;border:1px solid;border-radius:12px;background:#fff}
#empty{position:absolute;left:400px;top:500px;width:400px}
#low{position:absolute;left:400px;top:600px;width:343px;height:40px;border:1px solid}
dialog{width:300px;height:200px;transform:translate(40px,30px)}</style>
<button id="edge">端</button>
<div id="list"><div class="row" id="row"><b>名前</b><input type="radio" name="g" checked id="radio"></div><div class="row" id="next">次</div></div>
<div id="panel"><button id="inner">中のボタン</button></div><div id="empty"></div><div id="low"></div>
<dialog id="dialog"><button id="dialogButton">中</button></dialog></html>`;

const check = browserTests({
  html: pageHtml,
  viewport: { width: 1280, height: 860 },
  // 通知がスクロールバーに重ならないことを確認するので、非表示にしない
  launch: { ignoreDefaultArgs: ["--hide-scrollbars"] },
  async start(page) {
    await page.addScriptTag({ content: library });
    await page.evaluate(() => {
      window.sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      window.topOf = (el) => el.getBoundingClientRect().top;
    });
  },
});

const near = (actual, expected, gap, name) =>
  assert.ok(Math.abs(actual - expected) <= gap, `${name}: ${actual}（期待 ${expected}±${gap}）`);

check("動きを減らす設定では、256ms で終わる", async (page) => {
  const ms = await page.evaluate(async () => {
    UIFX.calm = true;
    const start = performance.now();
    await UIFX.split(document.getElementById("row"));
    return performance.now() - start;
  });
  assert.ok(ms < 450, `${ms}ms`);
});
check("エフェクトの終了後に要素が残らない", async (page) => {
  const layer = await page.evaluate(async () => {
    const button = document.getElementById("edge");
    await Promise.all([
      UIFX.split(document.getElementById("row")),
      UIFX.band(button, "保存しました", { hold: 100 }),
    ]);
    const layer = document.querySelector("[aria-hidden]");
    return { children: layer.childElementCount, width: layer.getBoundingClientRect().width };
  });
  assert.deepEqual(layer, { children: 0, width: 0 });
});

// ── 削除 ──
check("分割用の複製に、親要素のスタイルを引き継ぐ", async (page) => {
  const same = await page.evaluate(() => {
    const row = document.getElementById("row");
    const looks = ["color", "fontSize", "letterSpacing", "borderBottomWidth", "display"];
    const read = (el) => looks.map((name) => getComputedStyle(el)[name]).join();
    const before = [read(row), read(row.querySelector("b"))];
    UIFX.rate = 0.01;
    UIFX.split(row);
    const piece = document.querySelector("[aria-hidden] .row");
    return [read(piece), read(piece.querySelector("b"))].join() === before.join();
  });
  assert.ok(same);
});
check("分割しても、元のラジオボタンの選択が外れない", async (page) => {
  const isChecked = await page.evaluate(() => {
    UIFX.split(document.getElementById("row"));
    return document.getElementById("radio").checked;
  });
  assert.ok(isChecked);
});
check("削除した後、下の行が滑らかに詰まる", async (page) => {
  const { from, to, step } = await page.evaluate(async () => {
    const row = document.getElementById("row");
    const next = document.getElementById("next");
    const tops = [];
    let isRunning = true;
    const watch = () => {
      tops.push(topOf(next));
      if (isRunning) requestAnimationFrame(watch);
    };
    watch();
    await UIFX.split(row, () => row.remove());
    await sleep(50);
    isRunning = false;
    const steps = tops.slice(1).map((y, i) => Math.abs(y - tops[i]));
    return { from: tops[0], to: tops.at(-1), step: Math.max(...steps) };
  });
  assert.deepEqual([from, to], [252, 200]);
  assert.ok(step < 40, `1 フレームで ${step}px 動いた`);
});
check("削除処理が遅れても、行が再表示されない", async (page) => {
  const seen = await page.evaluate(async () => {
    const row = document.getElementById("row");
    let visibility;
    await UIFX.split(row, async () => {
      await sleep(120);
      visibility = getComputedStyle(row).visibility;
      row.remove();
    });
    return visibility;
  });
  assert.equal(seen, "hidden");
});
check("呼び出し側が後から行を削除しても、行が再表示されない", async (page) => {
  const seenCount = await page.evaluate(async () => {
    const row = document.getElementById("row");
    let isGone = false;
    let count = 0;
    const timer = setInterval(() => {
      if (isGone && row.isConnected && getComputedStyle(row).visibility !== "hidden") count++;
    }, 1);
    await UIFX.split(row, () => {
      isGone = true;
      setTimeout(() => row.remove(), 10);
    });
    await sleep(50);
    clearInterval(timer);
    return count;
  });
  assert.equal(seenCount, 0);
});
check("続けて 2 回呼んでも、削除処理は 1 回だけ実行する", async (page) => {
  const count = await page.evaluate(async () => {
    const row = document.getElementById("row");
    let calls = 0;
    UIFX.calm = true;
    const remove = () => {
      calls++;
      row.remove();
    };
    const first = UIFX.split(row, remove);
    await sleep(100);
    await Promise.all([first, UIFX.split(row, remove)]);
    return calls;
  });
  assert.equal(count, 1);
});
check("削除されなかったときは、元の表示に戻る", async (page) => {
  const result = await page.evaluate(async () => {
    const row = document.getElementById("row");
    await UIFX.split(row);
    return [row.getBoundingClientRect().height, getComputedStyle(row).visibility];
  });
  assert.deepEqual(result, [40, "visible"]);
});

// ── 通知 ──
check("通知がスクロールに追従し、重ならない", async (page) => {
  const { count, gaps } = await page.evaluate(async () => {
    const button = document.getElementById("edge");
    UIFX.band(button, "1つ目");
    UIFX.band(button, "2つ目");
    await sleep(400);
    const bands = [...document.querySelectorAll("[aria-hidden] > div")];
    const gap = () => topOf(bands[0]) - topOf(button);
    const first = gap();
    scrollTo(0, 60);
    await sleep(100);
    return { count: bands.length, gaps: [first, gap()] };
  });
  assert.equal(count, 1);
  near(gaps[1], gaps[0], 1, "帯とボタンの間");
});
for (const [device, options] of Object.entries({ パソコン: {}, スマホ: phone }))
  check(
    `長い通知が、画面からはみ出さない（${device}）`,
    async (page) => {
      const box = await page.evaluate(async () => {
        const text = "保存しました。ほかの人にも見えるようになるまで、数分かかることがあります";
        UIFX.band(document.getElementById("edge"), text);
        await sleep(400);
        const band = document.querySelector("[aria-hidden] > div").getBoundingClientRect();
        return { left: band.left, right: band.right, width: document.documentElement.clientWidth };
      });
      assert.ok(box.left >= 0 && box.right <= box.width, JSON.stringify(box));
    },
    options,
  );
check("ボタンのあるダイアログが閉じても、通知は同じ位置に残る", async (page) => {
  const [before, after] = await page.evaluate(async () => {
    const dialog = document.getElementById("dialog");
    dialog.showModal();
    UIFX.band(document.getElementById("dialogButton"), "保存しました");
    await sleep(400);
    const place = () => {
      const { left, top, width } = document
        .querySelector("[aria-hidden] > div")
        .getBoundingClientRect();
      return { left, top, isSeen: width > 0 };
    };
    const first = place();
    dialog.close();
    scrollTo(0, 60);
    await sleep(100);
    return [first, place()];
  });
  assert.equal(before.isSeen, true);
  assert.deepEqual(after, before);
});

// ── 読み込み ──
check("短時間で終わる読み込みでは、何も表示しない", async (page) => {
  const isShown = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    const loading = UIFX.load(panel);
    await sleep(200);
    await loading.done();
    await sleep(500);
    return Boolean(panel.querySelector("canvas"));
  });
  assert.equal(isShown, false);
});
for (const [device, options] of Object.entries({ パソコン: {}, スマホ: phone }))
  check(
    `ボタンを表示してもアニメーションの位置が変わらず、はみ出さない（${device}）`,
    async (page) => {
      const result = await page.evaluate(async () => {
        const panel = document.getElementById("panel");
        if (innerWidth < 500) panel.style.cssText = "left:16px;width:343px";
        Object.assign(UIFX, { wait: 0, controls: 300, long: 600 });
        UIFX.load(panel, { onCancel() {} });
        await sleep(150);
        const first = topOf(panel.querySelector("canvas"));
        await sleep(700);
        const frame = panel.getBoundingClientRect();
        const outside = [...panel.lastChild.querySelectorAll("button, div, canvas")].filter(
          (el) => {
            const box = el.getBoundingClientRect();
            return box.height && (box.top < frame.top || box.bottom > frame.bottom);
          },
        );
        const moved = topOf(panel.querySelector("canvas")) - first;
        return { moved, outside: outside.length, text: panel.textContent };
      });
      near(result.moved, 0, 0.6, "アニメーション");
      assert.equal(result.outside, 0);
      assert.match(result.text, /読み込んでいます….*キャンセル.*時間がかかっています/);
    },
    options,
  );
check("oklch() などで指定した色も使える", async (page) => {
  const [red, green, blue] = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    for (const i of [1, 2, 3]) panel.style.setProperty(`--fx-metal${i}`, "oklch(0.63 0.26 29)");
    UIFX.load(panel, { wait: 0 });
    await sleep(100);
    const canvas = panel.querySelector("canvas");
    const center = [canvas.width / 2, canvas.height / 2];
    return [...canvas.getContext("2d").getImageData(...center, 1, 1).data];
  });
  assert.ok(red > 200 && green < 60 && blue < 60, [red, green, blue].join());
});
check("低い枠でも、文言と「キャンセル」が枠内に収まる", async (page) => {
  const outside = await page.evaluate(async () => {
    const low = document.getElementById("low");
    Object.assign(UIFX, { wait: 0, controls: 100, long: 200 });
    UIFX.load(low, { label: "エクスポートしています", onCancel() {} });
    await sleep(500);
    const frame = low.getBoundingClientRect();
    return [...low.querySelectorAll("button, div, canvas")].filter((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.height && (box.top < frame.top || box.bottom > frame.bottom || box.right > frame.right)
      );
    }).length;
  });
  assert.equal(outside, 0);
});
check("枠の大きさが変わったら、収まるように組み直す", async (page) => {
  const overflow = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    UIFX.controls = 100;
    UIFX.load(panel, { wait: 0, onCancel() {} });
    await sleep(200);
    panel.lastChild.querySelector("button:last-child").focus();
    panel.style.height = "80px";
    await sleep(100);
    const frame = panel.getBoundingClientRect();
    const parts = [...panel.lastChild.querySelectorAll("canvas,div,button")]
      .map((part) => part.getBoundingClientRect())
      .filter((box) => box.width);
    const most = Math.max(
      ...parts.map((box) => Math.max(frame.top - box.top, box.bottom - frame.bottom)),
    );
    return { most, focused: document.activeElement.textContent };
  });
  assert.ok(overflow.most <= 0, `はみ出し ${overflow.most}px`);
  assert.equal(overflow.focused, "キャンセル");
});
check("空の枠でも表示され、終了すると高さが元に戻る", async (page) => {
  const heights = await page.evaluate(async () => {
    const empty = document.getElementById("empty");
    const loading = UIFX.load(empty, { wait: 0 });
    await sleep(100);
    const during = empty.getBoundingClientRect().height;
    loading.close();
    return [during, empty.getBoundingClientRect().height];
  });
  assert.deepEqual(heights, [64, 0]);
});
check("画面全体の読み込みで、文言が表示され、スクリーンリーダーにも伝わる", async (page) => {
  const result = await page.evaluate(async () => {
    UIFX.load(document.body, { wait: 0, label: "準備しています" });
    await sleep(300);
    const words = document.querySelector("canvas + div > div");
    const voice = document.querySelector("[role=status]");
    const { top, bottom } = words.getBoundingClientRect();
    return {
      isSeen: words.textContent === "準備しています" && top > 0 && bottom < innerHeight,
      isHeard: !voice.closest("[inert]") && voice.textContent !== "",
    };
  });
  assert.deepEqual(result, { isSeen: true, isHeard: true });
});
check("終了すると、枠とフォーカスが元に戻る", async (page) => {
  const result = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    const inner = document.getElementById("inner");
    inner.focus();
    const loading = UIFX.load(panel, { wait: 0 });
    await sleep(100);
    await loading.done();
    return [panel.style.position, document.activeElement.id, inner.inert, panel.ariaBusy];
  });
  assert.deepEqual(result, ["", "inner", false, null]);
});
check("同じ枠で 2 回呼んでも、重ならない", async (page) => {
  const count = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    UIFX.load(panel, { wait: 0 });
    await sleep(100);
    UIFX.load(panel, { wait: 0 });
    await sleep(100);
    return panel.querySelectorAll("canvas").length;
  });
  assert.equal(count, 1);
});
check("枠が削除されたら、描画を止める", async (page) => {
  const frames = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    UIFX.load(panel, { wait: 0 });
    await sleep(100);
    panel.remove();
    await sleep(100);
    let count = 0;
    const original = requestAnimationFrame;
    window.requestAnimationFrame = (run) => (count++, original(run));
    await sleep(200);
    return count;
  });
  assert.equal(frames, 0);
});
check("完了のアニメーションは 512ms 以内に終わる", async (page) => {
  const ms = await page.evaluate(async () => {
    const loading = UIFX.load(document.getElementById("panel"), { wait: 0 });
    await sleep(700);
    const start = performance.now();
    await loading.done();
    return performance.now() - start;
  });
  assert.ok(ms < 600, `${ms}ms`);
});
check("非表示のタブでも done() が完了する", async (page) => {
  const isDone = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    const loading = UIFX.load(panel, { wait: 0 });
    await sleep(700);
    Object.defineProperty(document, "hidden", { get: () => true });
    window.requestAnimationFrame = () => 0;
    document.dispatchEvent(new Event("visibilitychange"));
    return Promise.race([loading.done().then(() => true), sleep(1500).then(() => false)]);
  });
  assert.equal(isDone, true);
});
