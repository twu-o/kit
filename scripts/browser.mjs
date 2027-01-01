// 部品のテストで使う、ブラウザーの起動と終了
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

// テストごとに新しいページを開き、start(page) で部品を初期化してから run(page) を実行する関数を返す。
// ページの中で発生したエラーも、失敗にする
export function browserTests({ html, start, launch, viewport = { width: 900, height: 760 } }) {
  let browser;
  before(async () => (browser = await chromium.launch(launch)));
  after(() => browser.close());

  return (name, run, options) =>
    test(name, async () => {
      const context = await browser.newContext({ viewport, ...options });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      // オリジンのないページでは localStorage が使えない
      await page.route("http://kit.test/**", (route) =>
        route.fulfill({ contentType: "text/html", body: html }),
      );
      await page.goto("http://kit.test/");
      await start(page);
      try {
        await run(page);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });
}
