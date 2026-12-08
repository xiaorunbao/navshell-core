#!/usr/bin/env node
/**
 * IndexNow 主动推送：把 sitemap 里的 URL 一次性告诉 Bing / Yandex / Seznam / Naver。
 *
 * 为什么单做这一步：ChatGPT 搜索与 Copilot 的内容来源是 Bing 索引，
 * 等自然抓取通常要几天到几周；IndexNow 是官方通道，推送后通常几小时内进索引。
 *
 * 用法：
 *   SITE_URL=https://autonav.de5.net:8443 node scripts/indexnow.mjs
 *   SITE_URL=https://autonav.de5.net:8443 node scripts/indexnow.mjs --dry-run
 *   SITE_URL=https://autonav.de5.net:8443 node scripts/indexnow.mjs --limit=200
 *
 * key 文件放在 public/indexnow-<key>.txt（文件名里的 <key> 必须与内容一致），
 * 部署后可通过 <SITE_URL>/indexnow-<key>.txt 校验归属。
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENDPOINT = "https://api.indexnow.org/indexnow";
const BATCH = 10_000; // 协议单次上限

const siteUrl = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
const dryRun = process.argv.includes("--dry-run");
const limitArg = process.argv.find((arg) => arg.startsWith("--limit="));
const limit = limitArg ? Number(limitArg.split("=")[1]) : 0;

if (!siteUrl) {
  console.error("缺少 SITE_URL，例如：SITE_URL=https://autonav.de5.net:8443 node scripts/indexnow.mjs");
  process.exit(1);
}

/** 从 public 目录找 indexnow-<key>.txt，文件名与文件内容必须一致 */
async function readKey() {
  const dir = path.join(ROOT, "public");
  const files = (await readdir(dir)).filter((name) => /^indexnow-[0-9a-f]{8,128}\.txt$/i.test(name));
  if (files.length === 0) throw new Error("public/ 下没有 indexnow-<key>.txt，请先生成校验文件");
  const file = files[0];
  const key = file.slice("indexnow-".length, -".txt".length);
  const content = (await readFile(path.join(dir, file), "utf8")).trim();
  if (content !== key) throw new Error(`${file} 内容与文件名不一致，IndexNow 会校验失败`);
  return { key, file };
}

/** 拉 XML：优先 fetch，失败回退 curl（Node 的 OpenSSL 对部分自签/端口配置会握手失败） */
async function fetchXml(url) {
  try {
    const res = await fetch(url, { headers: { "user-agent": "nav-web-indexnow/1.0" } });
    if (!res.ok) throw new Error(`拉取 ${url} 失败：HTTP ${res.status}`);
    return await res.text();
  } catch (error) {
    const { stdout } = await run("curl", ["-s", "--ssl-no-revoke", "--max-time", "60", url], {
      maxBuffer: 64 * 1024 * 1024,
    });
    if (!stdout.trim()) throw error;
    return stdout;
  }
}

/** 从 sitemap 取全部 <loc>，sitemap 索引文件则递归一层 */
async function collectUrls(url, depth = 0) {
  const xml = await fetchXml(url);
  const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);

  // <sitemapindex> 里是子地图地址，递归取一层足够（本站在用单一 urlset）
  if (/<sitemapindex/.test(xml) && depth === 0) {
    const nested = await Promise.all(locs.map((child) => collectUrls(child, depth + 1)));
    return nested.flat();
  }
  return locs;
}

const { key, file } = await readKey();
const keyLocation = `${siteUrl}/${file}`;
const urls = await collectUrls(`${siteUrl}/sitemap.xml`);
const target = limit > 0 ? urls.slice(0, limit) : urls;

console.log(`key=${key} 校验文件=${keyLocation}`);
console.log(`sitemap 共 ${urls.length} 条，本次提交 ${target.length} 条${dryRun ? "（dry-run）" : ""}`);

if (dryRun) process.exit(0);

let ok = 0;
for (let i = 0; i < target.length; i += BATCH) {
  const urlList = target.slice(i, i + BATCH);
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(siteUrl).host, key, keyLocation, urlList }),
  });
  // 200/202 表示已接收；422 通常是 key 校验或 URL 不属于该 host
  console.log(`批次 ${i / BATCH + 1}：HTTP ${res.status} ${res.statusText}`);
  if (!res.ok) {
    console.error(await res.text());
    process.exitCode = 1;
    break;
  }
  ok += urlList.length;
}
console.log(`完成，已提交 ${ok} 条`);