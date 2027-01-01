#!/usr/bin/env node
// 計算式から生成するファイルを書き出す: tokens.json・a11y/contrast.json・docs/contrast.md の表。
// 使い方: node scripts/build.mjs（生成する） / node scripts/build.mjs --check（現在のファイルと一致するか検査する）
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { makePairs, makeTables } from "./contrast.mjs";
import { makeTokens } from "./tokens.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

// <!-- build:名前 --> と <!-- /build --> の間だけを置き換える
function withTables(text, tables) {
  return Object.entries(tables).reduce((out, [name, table]) => {
    const mark = new RegExp(`(<!-- build:${name} -->\\n)[\\s\\S]*?(\\n<!-- /build -->)`);
    if (!mark.test(out)) throw new Error(`docs/contrast.md に build:${name} の目印がありません`);
    return out.replace(mark, `$1\n${table}\n$2`);
  }, text);
}

const files = {
  "tokens.json": json(makeTokens()),
  "a11y/contrast.json": json(makePairs()),
  "docs/contrast.md": withTables(readFileSync(at("docs/contrast.md"), "utf8"), makeTables()),
};

const isCheck = process.argv.includes("--check");
for (const [path, text] of Object.entries(files)) {
  if (!isCheck) {
    writeFileSync(at(path), text);
    console.log(`生成しました: ${path}`);
    continue;
  }
  let now = "";
  try {
    now = readFileSync(at(path), "utf8");
  } catch {
    // ファイルがなければ、一致しないと見なす
  }
  if (now === text) console.log(`一致しています: ${path}`);
  else {
    console.error(`計算式の結果と一致しません: ${path}（npm run build で再生成してください）`);
    process.exitCode = 1;
  }
}
