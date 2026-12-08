/**
 * 一次性 SQL 执行器（T3-1 用来落 011 建表）：
 * node scripts/apply-sql.mjs sql/011_nav_setting.sql
 * 只是临时入口，T3-2 的 migrate.mjs 上线后以它为准。
 */
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

const file = process.argv[2];
if (!file) {
  console.error("用法：node scripts/apply-sql.mjs <sql 文件>");
  process.exit(1);
}

const sql = await readFile(file, "utf8");
const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT ?? 3307),
  user: process.env.MYSQL_USER ?? "nav_app",
  password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
  database: process.env.MYSQL_DATABASE ?? "nav",
  charset: "utf8mb4",
  multipleStatements: true,
  timezone: "+08:00",
});

try {
  await conn.query(sql);
  console.log(`${file} 执行完成`);
} finally {
  await conn.end();
}
