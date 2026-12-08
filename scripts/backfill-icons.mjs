#!/usr/bin/env node
/**
 * 图标/描述回填：把 public/icons/manifest.json 里已有的结果写回 nav_site。
 *
 * 使用场景：重新导入采集数据后，site 行是新建的（icon 为空），但域名图标早就抓过了，
 * fetch-icons.mjs 命中缓存会跳过这些 host，于是库里留空。这里只做「缓存 -> 库」的回填，不发起网络请求。
 *
 * 用法：node scripts/backfill-icons.mjs [--dry-run]
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import mysql from "mysql2/promise";

const ROOT = process.cwd();
const DRY = process.argv.includes("--dry-run");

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

const manifest = JSON.parse(readFileSync(join(ROOT, "public", "icons", "manifest.json"), "utf8"));

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT ?? 3307),
  user: process.env.MYSQL_USER ?? "nav_app",
  password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
  database: process.env.MYSQL_DATABASE ?? "nav",
  charset: "utf8mb4",
});

try {
  const [rows] = await conn.query(
    "SELECT `id`, `host`, `description` FROM `nav_site` WHERE `yn`=1 AND `status`=1 AND (`icon` IS NULL OR `icon`='')",
  );

  let filled = 0;
  let descFilled = 0;
  let unmatched = 0;
  for (const row of rows) {
    const entry = manifest[row.host];
    if (!entry?.icon) {
      unmatched++;
      continue;
    }
    // 描述只补短文案，不覆盖更完整的已有描述
    const currentLen = String(row.description ?? "").length;
    const newDesc = currentLen < 40 && String(entry.description ?? "").length >= 40 ? entry.description : row.description;
    if (newDesc !== row.description) descFilled++;
    filled++;
    if (!DRY) {
      await conn.execute(
        "UPDATE `nav_site` SET `icon`=?, `iconStatus`=?, `description`=?, `updateTime`=NOW(), `updateBy`='icon-backfill' WHERE `id`=?",
        [entry.icon, entry.status ?? "ok", newDesc, row.id],
      );
    }
  }

  const [[quality]] = await conn.query(
    "SELECT COUNT(*) AS online, SUM(`icon` IS NULL OR `icon`='') AS noIcon FROM `nav_site` WHERE `yn`=1 AND `status`=1",
  );
  console.log(
    `${DRY ? "[dry-run] " : ""}待回填 ${rows.length} 条：命中缓存 ${filled}，补描述 ${descFilled}，缓存无记录 ${unmatched}`,
  );
  console.log(`库内水位 ${JSON.stringify({ online: Number(quality.online), noIcon: Number(quality.noIcon) })}`);
} finally {
  await conn.end();
}