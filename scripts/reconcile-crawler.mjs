#!/usr/bin/env node
/**
 * 采集侧 vs 库内对账：把爬虫输出的唯一站点与 nav_site 按 urlKey 比对，列出未落库的地址。
 *
 * 用法：
 *   node scripts/reconcile-crawler.mjs [--source ai-bot] [--artifact ../nav-crawler/output/ai-bot/links.json]
 *
 * 只读脚本，不写库；缺失项非 0 时以退出码 1 结束，方便挂在部署前置检查里。
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import mysql from "mysql2/promise";
import { hostOf, urlKeyOf } from "../src/lib/nav/normalize.mjs";

const ROOT = process.cwd();

/** 读取 .env.local / .env，只填充未设置的环境变量，避免覆盖调用方传入的值 */
function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const rawLine of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}
loadEnvFile(join(ROOT, ".env.local"));
loadEnvFile(join(ROOT, ".env"));

/** 解析 --key value 形式的参数 */
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const source = args.source ?? "ai-bot";
const artifact = resolve(ROOT, args.artifact ?? `../nav-crawler/output/${source}/links.json`);
if (!existsSync(artifact)) {
  console.error(`找不到采集产物：${artifact}`);
  process.exit(2);
}

// 采集侧唯一站点：剔除指向源站自身的详情页兜底链接
const data = JSON.parse(readFileSync(artifact, "utf8"));
const sourceHost = hostOf(data.meta?.entry ?? "");
const crawlKeys = new Map();
for (const cat of data.categories) {
  for (const sub of cat.subCategories) {
    for (const link of sub.links) {
      if (sourceHost && hostOf(link.url) === sourceHost) continue;
      crawlKeys.set(urlKeyOf(link.url), link.name);
    }
  }
}

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT ?? 3307),
  user: process.env.MYSQL_USER ?? "nav_app",
  password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
  database: process.env.MYSQL_DATABASE ?? "nav",
  charset: "utf8mb4",
});
// MySQL 的 IN 列表分批查，避免一次塞 1600+ 个占位符
const allKeys = [...crawlKeys.keys()];
const found = new Set();
for (let i = 0; i < allKeys.length; i += 500) {
  const [rows] = await conn.query("SELECT `urlKey` FROM `nav_site` WHERE `yn`=1 AND `urlKey` IN (?)", [allKeys.slice(i, i + 500)]);
  for (const row of rows) found.add(row.urlKey);
}
await conn.end();

const missing = allKeys.filter((key) => !found.has(key));
console.log(`[reconcile:${source}] 采集唯一站点 ${allKeys.length} | 库内命中 ${found.size} | 缺失 ${missing.length}`);
for (const key of missing.slice(0, 50)) console.log(`  缺：${crawlKeys.get(key)} -> ${key}`);
if (missing.length > 50) console.log(`  …… 其余 ${missing.length - 50} 条略`);
process.exit(missing.length ? 1 : 0);