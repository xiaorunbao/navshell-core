#!/usr/bin/env node
/**
 * 数据库备份（T3-6）：纯 node 实现，不依赖 mysqldump。
 *
 *   node scripts/backup.mjs                    # 备份到 backups/<时间戳>.sql
 *   node scripts/backup.mjs --keep 10          # 备份并只保留最近 10 份
 *   node scripts/backup.mjs --out backups/x.sql
 *
 * 连接参数与 migrate.mjs 同口径：DATABASE_URL 优先，其次 MYSQL_*（默认 127.0.0.1:3307）。
 * 产物为可直接 `node scripts/restore.mjs --file xxx.sql` 回灌的 SQL：
 * 每张表 DROP IF EXISTS + CREATE + INSERT（分批 500 行一条多值 INSERT）。
 */
import { createWriteStream, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

const BACKUP_DIR = path.resolve(process.cwd(), "backups");
const BATCH = 500;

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
    };
  }
  return {
    host: process.env.MYSQL_HOST ?? "127.0.0.1",
    port: Number(process.env.MYSQL_PORT ?? 3307),
    user: process.env.MYSQL_USER ?? "nav_app",
    password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
    database: process.env.MYSQL_DATABASE ?? "nav",
    charset: "utf8mb4",
  };
}

/** SQL 字面量转义：反斜杠、单引号、控制字符；二进制列（blob）按 HEX 兜底。 */
function sqlValue(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  if (value instanceof Date) return `'${value.toISOString().slice(0, 19).replace("T", " ")}'`;
  if (Buffer.isBuffer(value)) return `UNHEX('${value.toString("hex")}')`;
  if (typeof value === "object") return `'${JSON.stringify(value).replace(/\\/g, "\\\\").replace(/'/g, "''").replace(/\n/g, "\\n").replace(/\r/g, "\\r")}'`;
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''").replace(/\n/g, "\\n").replace(/\r/g, "\\r")}'`;
}

async function main() {
  const args = process.argv.slice(2);
  const keep = Number(args[args.indexOf("--keep") + 1]) || 0;
  const outIdx = args.indexOf("--out");
  const conn = await mysql.createConnection(options());
  const dbName = options().database;

  const [tables] = await conn.query("SHOW TABLES");
  const tableKey = Object.keys(tables[0])[0];
  const names = tables.map((row) => row[tableKey]).filter((name) => name !== "nav_schema_version");

  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
  const file = outIdx >= 0 ? args[outIdx + 1] : path.join(BACKUP_DIR, `backup-${stamp}.sql`);
  mkdirSync(path.dirname(file), { recursive: true });
  const out = createWriteStream(file, { encoding: "utf8" });

  out.write(`-- nav-web backup ${new Date().toISOString()}\n`);
  out.write(`-- database: ${dbName} tables: ${names.length}\n`);
  out.write("SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n\n");

  let totalRows = 0;
  for (const table of names) {
    const [create] = await conn.query(`SHOW CREATE TABLE \`${table}\``);
    out.write(`DROP TABLE IF EXISTS \`${table}\`;\n${create[0]["Create Table"]};\n\n`);

    const [countRows] = await conn.query(`SELECT COUNT(*) AS c FROM \`${table}\``);
    const count = Number(countRows[0].c);
    if (!count) continue;

    const [columns] = await conn.query(`SHOW COLUMNS FROM \`${table}\``);
    const colList = columns.map((col) => `\`${col.Field}\``).join(",");
    for (let offset = 0; offset < count; offset += BATCH) {
      const [rows] = await conn.query(`SELECT ${colList} FROM \`${table}\` LIMIT ${BATCH} OFFSET ${offset}`);
      if (!rows.length) break;
      const values = rows.map((row) => `(${Object.values(row).map(sqlValue).join(",")})`).join(",\n");
      out.write(`INSERT INTO \`${table}\` (${colList}) VALUES\n${values};\n\n`);
      totalRows += rows.length;
    }
  }

  out.write("SET FOREIGN_KEY_CHECKS=1;\n");
  await new Promise((resolve, reject) => { out.end(resolve, reject); });
  await conn.end();
  console.log(`✅ 备份完成：${file}（${names.length} 张表 / ${totalRows} 行）`);

  // 只保留最近 N 份（按修改时间倒序）
  if (keep > 0) {
    const files = readdirSync(BACKUP_DIR)
      .filter((name) => name.endsWith(".sql"))
      .map((name) => path.join(BACKUP_DIR, name))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    for (const old of files.slice(keep)) {
      unlinkSync(old);
      console.log(`🗑️ 清理旧备份：${path.basename(old)}`);
    }
  }
}

main().catch((error) => {
  console.error("❌ 备份失败：", error.message);
  process.exit(1);
});
