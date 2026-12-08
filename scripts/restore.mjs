#!/usr/bin/env node
/**
 * 恢复备份（T3-6）：把 backup.mjs 产出的 SQL 回灌数据库。
 *
 *   node scripts/restore.mjs --file backups/backup-xxx.sql
 *
 * 危险操作：先 DROP 备份文件里出现的表再重建（备份文件自带 DROP IF EXISTS），
 * 执行前会要求显式传 --yes 确认，避免手滑清库。
 */
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

function options() {
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, "") || "nav",
      charset: "utf8mb4",
      multipleStatements: true,
    };
  }
  return {
    host: process.env.MYSQL_HOST ?? "127.0.0.1",
    port: Number(process.env.MYSQL_PORT ?? 3307),
    user: process.env.MYSQL_USER ?? "nav_app",
    password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
    database: process.env.MYSQL_DATABASE ?? "nav",
    charset: "utf8mb4",
    multipleStatements: true,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf("--file");
  if (fileIdx < 0 || !args[fileIdx + 1]) {
    console.error("用法：node scripts/restore.mjs --file backups/backup-xxx.sql [--yes]");
    process.exit(1);
  }
  const file = args[fileIdx + 1];
  const confirmed = args.includes("--yes");
  if (!confirmed) {
    console.error("⚠️ 恢复会先 DROP 备份中出现的表再重建。确认无误请加 --yes 重新执行。");
    process.exit(1);
  }

  const sql = readFileSync(file, "utf8");
  const conn = await mysql.createConnection(options());
  try {
    await conn.query(sql);
    const [tables] = await conn.query("SHOW TABLES");
    console.log(`✅ 恢复完成：${file}（${tables.length} 张表）`);
  } finally {
    await conn.end();
  }
}

main().catch((error) => {
  console.error("❌ 恢复失败：", error.message);
  process.exit(1);
});
