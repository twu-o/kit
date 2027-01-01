#!/usr/bin/env node
// リリースに添付するファイルを dist/ に作る: 部品をまとめた zip、tokens.json、SHA256SUMS。
// zip に含めるファイルは package.json の files と同じ。コミット済みの内容から作るため、先にコミットする。
// 使い方: node scripts/pack.mjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const { name, version, files } = JSON.parse(readFileSync(`${root}package.json`, "utf8"));
const git = (...args) => execFileSync("git", args, { cwd: root });

const base = `${name.split("/").pop()}-v${version}`;
const dist = `${root}dist`;
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);

const paths = ["README.md", ...files].map((path) => `:(glob)${path}`);
git(
  "archive",
  "--format=zip",
  `--prefix=${base}/`,
  `--output=${dist}/${base}.zip`,
  "HEAD",
  ...paths,
);
writeFileSync(`${dist}/tokens.json`, git("show", "HEAD:tokens.json"));

const sums = [`${base}.zip`, "tokens.json"].map((file) => {
  const hash = createHash("sha256")
    .update(readFileSync(`${dist}/${file}`))
    .digest("hex");
  return `${hash}  ${file}\n`;
});
writeFileSync(`${dist}/SHA256SUMS`, sums.join(""));
console.log(sums.join(""));
