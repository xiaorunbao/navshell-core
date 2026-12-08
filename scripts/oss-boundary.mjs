#!/usr/bin/env node
/**
 * 开源边界检查与导出（单一入口，两个模式）
 *
 *   node scripts/oss-boundary.mjs check             体检：公开文件是否引用了私有模块
 *   node scripts/oss-boundary.mjs export <目标目录>  按边界导出公开仓，并自动复检
 *
 * 为什么不用 .gitignore：.gitignore 只挡新增文件，挡不住公开文件 import 私有模块。
 * 有人把订单模块 import 进首页，.gitignore 毫无反应，拆出去的仓直接编译失败。
 *
 * 覆盖件（override）：某些文件私有仓有完整实现，公开仓需要一份等价但去依赖的版本，
 * 配置里给该文件标 override 即可，导出时用覆盖件替换，路径保持同名，调用方无感。
 */

import { readFile, writeFile, mkdir, copyFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
// 任意层级都跳过的目录（依赖与构建产物）与只在仓库根跳过的目录（数据包、备份、比对目录）
const ALWAYS_SKIP = new Set(["node_modules", ".next", ".git"]);
const ROOT_ONLY_SKIP = new Set(["backups", "data", ".cmp"]);

/** 把 oss-boundary.config.json 的 glob 编译成正则，支持 ** / * / ? 三档 */
function toRegExp(glob) {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\u0000/g, ".*");
  return new RegExp(`^${escaped}$`);
}

function createClassifier(config) {
  const rules = config.rules.map((rule) => ({ ...rule, re: toRegExp(rule.glob) }));
  return (relPath) => {
    const hit = rules.find((rule) => rule.re.test(relPath));
    return hit ? { zone: hit.zone, reason: hit.reason, override: hit.override } : { zone: config.defaultZone, reason: "默认归属" };
  };
}

/** 递归列出相对路径；跳过构建产物与依赖，避免几万次系统调用 */
async function walk(dir, acc = [], depth = 0) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (ALWAYS_SKIP.has(entry.name)) continue;
    if (depth === 0 && ROOT_ONLY_SKIP.has(entry.name)) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(abs, acc, depth + 1);
    else acc.push(path.relative(ROOT, abs).split(path.sep).join("/"));
  }
  return acc;
}

/** 解析 import 说明符到真实文件：@/ 走 src，其余按相对路径补扩展名 */
function resolveSpecifier(spec, fromRel) {
  if (!spec.startsWith("@/") && !spec.startsWith(".")) return null;
  const base = spec.startsWith("@/")
    ? path.join(ROOT, "src", spec.slice(2))
    : path.resolve(ROOT, path.dirname(fromRel), spec);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}.js`, path.join(base, "index.ts"), path.join(base, "index.tsx")];
  return candidates.find((item) => existsSync(item) && !item.endsWith(path.sep)) ?? null;
}

const IMPORT_RE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']/g;

/** 在给定文件清单里找 core→cloud 的越界；带覆盖件的目标视为已在公开仓落地 */
async function findViolations(files, classify) {
  const violations = [];
  for (const file of files) {
    const verdict = classify(file);
    if (verdict.zone !== "core") continue;
    // 有覆盖件的文件，按覆盖件的内容体检（那才是真正发布的版本）；
    // 导出树里覆盖件不存在，就退回读原文件，保证脚本在任何一棵树里都能跑
    const overridePath = verdict.override ? path.join(ROOT, verdict.override) : null;
    const sourcePath = overridePath && existsSync(overridePath) ? overridePath : path.join(ROOT, file);
    const source = await readFile(sourcePath, "utf8");
    for (const match of source.matchAll(IMPORT_RE)) {
      const abs = resolveSpecifier(match[1], file);
      if (!abs) continue;
      const target = path.relative(ROOT, abs).split(path.sep).join("/");
      const targetVerdict = classify(target);
      if (targetVerdict.zone !== "cloud" || targetVerdict.override) continue;
      violations.push({ from: file, to: target, reason: targetVerdict.reason, line: source.slice(0, match.index).split("\n").length });
    }
  }
  return violations;
}

function summarize(files, classify) {
  const tally = { core: 0, cloud: 0, exclude: 0 };
  for (const file of files) tally[classify(file).zone] += 1;
  return tally;
}

async function loadContext() {
  const config = JSON.parse(await readFile(path.join(ROOT, "oss-boundary.config.json"), "utf8"));
  const classify = createClassifier(config);
  const files = await walk(ROOT);
  return { config, classify, files };
}

async function check() {
  const { config, classify, files } = await loadContext();
  const tally = summarize(files, classify);
  const violations = await findViolations(files, classify);
  const overrides = config.rules.filter((rule) => rule.override);

  console.log(`边界体检：公开 ${tally.core} 个文件 / 私有 ${tally.cloud} 个 / 排除 ${tally.exclude} 个`);
  console.log(`覆盖件：${overrides.length} 个（公开仓用等价实现替换私有实现）`);
  for (const rule of overrides) console.log(`  ${rule.glob}  <=  ${rule.override}`);
  if (violations.length === 0) {
    console.log("越界引用：0 条，公开部分可以独立编译。");
    return 0;
  }
  console.log(`越界引用：${violations.length} 条（公开文件引用了私有模块，拆仓后必编译失败）`);
  for (const item of violations) console.log(`  ${item.from}:${item.line}  ->  ${item.to}   [${item.reason}]`);
  return 1;
}

async function exportRepo(targetArg) {
  const { config, classify, files } = await loadContext();
  const target = path.resolve(ROOT, targetArg);
  // 私有文件不进公开仓；但带覆盖件的私有文件要用覆盖件「占位」发布，否则调用方缺模块
  const picked = files.filter((file) => classify(file).zone === "core" || Boolean(classify(file).override));

  for (const file of picked) {
    const dest = path.join(target, file);
    await mkdir(path.dirname(dest), { recursive: true });
    // 有覆盖件就用覆盖件，其余原样复制；覆盖件缺失时退回复制原文件
    const overridePath = classify(file).override ? path.join(ROOT, classify(file).override) : null;
    const from = overridePath && existsSync(overridePath) ? overridePath : path.join(ROOT, file);
    await copyFile(from, dest);
  }

  const lines = [
    "# 开源边界",
    "",
    "本文件由 `scripts/oss-boundary.mjs` 按 `oss-boundary.config.json` 生成，改边界请改配置。",
    "",
    `公开文件数：${picked.length}`,
    "",
    "## 公开仓里用覆盖件替换的模块",
    "",
    ...config.rules.filter((rule) => rule.override).map((rule) => `- \`${rule.glob}\` ← \`${rule.override}\``),
    "",
    "## 不在本仓的内容",
    "",
    ...config.rules.filter((rule) => rule.zone === "cloud").map((rule) => `- \`${rule.glob}\` — ${rule.reason}`),
    "",
  ];
  await writeFile(path.join(target, "BOUNDARY.md"), lines.join("\n"), "utf8");

  // 导出后复检：公开树里不应再出现任何私有模块的 import
  const exported = await walkDir(target);
  const leaks = await scanExported(target, exported, config);
  const dead = await scanDeadEndpoints(target, exported);
  console.log(`已导出 ${picked.length} 个公开文件到 ${target}`);
  if (leaks.length) {
    console.log(`复检失败：${leaks.length} 处仍引用私有模块`);
    for (const leak of leaks) console.log(`  ${leak.file}  ->  ${leak.spec}`);
    return 1;
  }
  console.log("复检通过：公开树内无私有模块引用。");
  // 断链只报告不判失败：这些是「需要接自己后端」的位置，接不接是产品决定
  if (dead.length) {
    console.log(`接口断链：${dead.length} 处（页面会调，但公开仓没有对应 route）`);
    for (const item of dead) console.log(`  ${item.file}  ->  ${item.url}`);
  } else {
    console.log("接口断链：0 处，公开仓单项目即可跑通全部页面。");
  }
  return 0;
}

async function walkDir(dir, acc = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) await walkDir(abs, acc);
    else acc.push(abs);
  }
  return acc;
}

/** 前端调用私有接口却没人接：编译能过，页面是死的，这是「拆完能不能用」的真正裂缝 */
const FETCH_RE = /(?:fetch|sendBeacon)\s*\(\s*[`"'](\/api\/[^`"')\s]*)/g;

/** 把 /api/analytics/trend?x=1 这类前缀映射到 route.ts；动态段截断的退回目录内任意 route.ts */
async function locateRoute(target, prefix) {
  const clean = prefix.split("?")[0].replace(/\/+$/, "");
  const staticPart = clean.split("${")[0].replace(/\/+$/, "");
  if (!staticPart.startsWith("/api/")) return true; // 非 /api 路径不在这里管
  const base = path.join(target, "src", "app", staticPart);
  if (existsSync(path.join(base, "route.ts"))) return true;
  if (!existsSync(base)) return false;
  // 动态路由（/api/site/${slug}）：目录下任意一层有 route.ts 就算通
  const stack = [base];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name === "route.ts") return true;
      if (entry.isDirectory()) stack.push(path.join(dir, entry.name));
    }
  }
  return false;
}

async function scanDeadEndpoints(target, files) {
  const dead = [];
  for (const abs of files) {
    if (!/\.(ts|tsx)$/.test(abs)) continue;
    const source = await readFile(abs, "utf8");
    for (const match of source.matchAll(FETCH_RE)) {
      if (await locateRoute(target, match[1])) continue;
      dead.push({ file: path.relative(target, abs).split(path.sep).join("/"), url: match[1].split("?")[0] });
    }
  }
  return dead;
}

/** 从配置推导私有 lib 名单：凡 zone=cloud 且路径在 src/lib/ 下的模块名 */
function privateLibNames(config) {
  return config.rules
    .filter((rule) => rule.zone === "cloud" && rule.glob.startsWith("src/lib/"))
    .map((rule) => path.basename(rule.glob).replace(/\.ts$/, ""));
}

/** 有覆盖件的模块名：公开仓里存在同名等价实现，import 它不算泄漏 */
function overriddenLibNames(config) {
  return config.rules
    .filter((rule) => rule.zone === "cloud" && rule.override)
    .map((rule) => path.basename(rule.glob).replace(/\.ts$/, ""));
}

async function scanExported(target, files, config) {
  const leaks = [];
  const privateNames = privateLibNames(config);
  const allowed = new Set(overriddenLibNames(config));
  for (const abs of files) {
    if (!/\.(ts|tsx|mjs)$/.test(abs)) continue;
    const source = await readFile(abs, "utf8");
    for (const match of source.matchAll(IMPORT_RE)) {
      const spec = match[1];
      if (!spec.startsWith("@/lib/")) continue;
      const name = spec.slice("@/lib/".length);
      if (!privateNames.includes(name) || allowed.has(name)) continue;
      leaks.push({ file: path.relative(target, abs).split(path.sep).join("/"), spec });
    }
  }
  return leaks;
}

const [, , mode, arg] = process.argv;
if (mode === "check") {
  process.exitCode = await check();
} else if (mode === "export" && arg) {
  process.exitCode = await exportRepo(arg);
} else {
  console.log("用法：node scripts/oss-boundary.mjs check | export <目标目录>");
  process.exitCode = 1;
}