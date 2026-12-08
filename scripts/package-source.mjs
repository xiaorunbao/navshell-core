#!/usr/bin/env node
/**
 * 生成可自动分发的源码包（G4）。
 *
 *   node scripts/package-source.mjs
 *
 * 用 `git archive` 从 HEAD 打包，只含已跟踪文件：
 * - 自动排除 node_modules、.next、.env.local、packages、data/downloads 等未跟踪/忽略内容；
 * - 产物落在 data/downloads/nav-shell-src.zip，由 /api/source 校验令牌后返回；
 * - 发布前先 commit，否则 zip 里没有最新改动。
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "data", "downloads");
const outFile = join(outDir, "nav-shell-src.zip");
mkdirSync(outDir, { recursive: true });

const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
console.log(`[package-source] 从 HEAD ${commit} 打包 → ${outFile}`);

execFileSync(
  "git",
  ["archive", "--format=zip", "--prefix=nav-shell/", "--output", outFile, "HEAD"],
  { stdio: "inherit" }
);

const size = statSync(outFile).size;
if (!size) throw new Error("源码包为空，检查 git archive 输出");
console.log(`[package-source] 完成：${(size / 1024 / 1024).toFixed(1)}MB，commit ${commit}`);
