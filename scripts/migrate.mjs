#!/usr/bin/env node
/**
 * 版本化迁移（T3-2）
 *
 *   node scripts/migrate.mjs status              # 已应用 / 待应用
 *   node scripts/migrate.mjs up                  # 应用到最新
 *   node scripts/migrate.mjs down                # 回退最新一版（需要 sql/rollback/<版本>.down.sql）
 *   node scripts/migrate.mjs baseline --upto 010 # 存量库登记基线，不执行 SQL
 *
 * 约定：
 * - sql/NNN_name.sql 的 NNN 就是版本号（0 补位），按数字升序执行；
 * - 每条 SQL 记录 checksum，之后文件被改过会报「校验不一致」，避免环境之间悄悄漂移；
 * - down 只做「按可回退脚本执行」，没有 down 脚本的版本拒绝回退——宁可报错，也不瞎删表。
 */
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const ROOT = path.resolve(process.cwd(), "sql");
const NAME_RE = /^(\d{3})_[\w-]+\.sql$/;

/**
 * 优先用 DATABASE_URL（容器里就是 mysql://nav_app:...@db:3306/nav）。
 * 注意：直接传连接串不会带 multipleStatements，一个文件里多条语句会在第二条报语法错，
 * 所以这里先拆 URL，再和分项 env 走同一份 options。
 */
function optionsFromUrl(raw) {
  const url = new URL(raw);
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, "") || "nav",
    charset: "utf8mb4",
    multipleStatements: true,
    timezone: "+08:00",
  };
}

const conn = await mysql.createConnection(
  process.env.DATABASE_URL ? optionsFromUrl(process.env.DATABASE_URL) : {
    host: process.env.MYSQL_HOST ?? "127.0.0.1",
    port: Number(process.env.MYSQL_PORT ?? 3307),
    user: process.env.MYSQL_USER ?? "nav_app",
    password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
    database: process.env.MYSQL_DATABASE ?? "nav",
    charset: "utf8mb4",
    multipleStatements: true,
    timezone: "+08:00",
  }
);

/** 读目录里所有正向脚本，按版本号升序。 */
async function listMigrations() {
  const files = (await readdir(ROOT)).filter((f) => NAME_RE.test(f));
  return files
    .map((file) => ({ file, version: Number(NAME_RE.exec(file)[1]) }))
    .sort((a, b) => a.version - b.version);
}

async function ensureTable() {
  await conn.execute(
    `CREATE TABLE IF NOT EXISTS \`nav_schema_version\` (
       \`version\` int NOT NULL,
       \`name\` varchar(128) NOT NULL,
       \`checksum\` char(64) NOT NULL,
       \`appliedAt\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
       PRIMARY KEY (\`version\`)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='已执行的 SQL 版本'`
  );
}

async function appliedMap() {
  const [rows] = await conn.execute("SELECT `version`,`name`,`checksum` FROM `nav_schema_version`");
  return new Map(rows.map((row) => [Number(row.version), row]));
}

function checksum(text) {
  return createHash("sha256").update(text).digest("hex");
}

async function status() {
  await ensureTable();
  const migrations = await listMigrations();
  const applied = await appliedMap();
  for (const item of migrations) {
    const row = applied.get(item.version);
    const text = await readFile(path.join(ROOT, item.file), "utf8");
    const drift = row && row.checksum !== checksum(text) ? "  ⚠ 文件已变更" : "";
    console.log(`${row ? "✅" : "⏳"} ${String(item.version).padStart(3, "0")} ${item.file}${drift}`);
  }
  const pending = migrations.filter((m) => !applied.has(m.version));
  console.log(`\n已应用 ${applied.size} / ${migrations.length}，待应用 ${pending.length}`);
}

async function up() {
  await ensureTable();
  const migrations = await listMigrations();
  const applied = await appliedMap();
  let count = 0;
  for (const item of migrations) {
    if (applied.has(item.version)) continue;
    const file = path.join(ROOT, item.file);
    const text = await readFile(file, "utf8");
    await conn.query(text); // multipleStatements 已在连接上开启
    await conn.execute(
      "INSERT INTO `nav_schema_version` (`version`,`name`,`checksum`) VALUES (?,?,?)",
      [item.version, item.file, checksum(text)]
    );
    console.log(`↑ 应用 ${item.file}`);
    count += 1;
  }
  console.log(count ? `\n完成，应用 ${count} 版` : "\n已是最新，无待应用脚本");
}

async function down() {
  await ensureTable();
  const migrations = await listMigrations();
  const applied = await appliedMap();
  const latest = migrations.filter((m) => applied.has(m.version)).pop();
  if (!latest) {
    console.log("没有已应用的版本可回退");
    return;
  }
  const downFile = path.join(ROOT, "rollback", `${String(latest.version).padStart(3, "0")}.down.sql`);
  let text;
  try {
    text = await readFile(downFile, "utf8");
  } catch {
    throw new Error(
      `版本 ${latest.version} 没有回退脚本（${path.relative(process.cwd(), downFile)}），拒绝瞎删。` +
        `\n如确实要回退，请先补 down 脚本：只撤销该版本自己新增的表/列。`
    );
  }
  await conn.query(text);
  await conn.execute("DELETE FROM `nav_schema_version` WHERE `version`=?", [latest.version]);
  console.log(`↓ 回退 ${latest.file}`);
}

/** 存量库登记基线：把 upto 及更早的版本写成已应用，不重复执行 SQL。 */
async function baseline(upto) {
  await ensureTable();
  const migrations = await listMigrations();
  const applied = await appliedMap();
  for (const item of migrations.filter((m) => m.version <= upto)) {
    if (applied.has(item.version)) continue;
    const text = await readFile(path.join(ROOT, item.file), "utf8");
    await conn.execute(
      "INSERT INTO `nav_schema_version` (`version`,`name`,`checksum`) VALUES (?,?,?)",
      [item.version, item.file, checksum(text)]
    );
    console.log(`· 登记基线 ${item.file}`);
  }
}

/** 首次启动自举：种子库已含 001–012 的表，但版本表为空时先登记基线，再向前应用。 */
async function auto() {
  await ensureTable();
  const applied = await appliedMap();
  if (applied.size === 0) {
    // 只有种子里已有 nav_setting 表时才敢标基线；完全空的库走正常 up
    const [rows] = await conn.query("SHOW TABLES LIKE 'nav_setting'");
    if (rows.length > 0) await baseline(12);
  }
  await up();
}

const command = process.argv[2] ?? "status";
try {
  if (command === "up") await up();
  else if (command === "down") await down();
  else if (command === "auto") await auto();
  else if (command === "baseline") {
    const raw = process.argv.find((arg) => arg.startsWith("--upto="))?.split("=")[1]
      ?? process.argv[process.argv.indexOf("--upto") + 1];
    if (!raw) throw new Error("baseline 需要 --upto 版本号，例如 --upto 010");
    await baseline(Number(raw));
  } else await status();
} finally {
  await conn.end();
}
