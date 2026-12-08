#!/usr/bin/env node
/**
 * 生产管理员初始化：创建/重置密码账号，并停用种子库里的 demo 账号。
 *
 *   node scripts/set-admin-password.mjs --account admin --password '强随机密码' --name 站长
 *   # 或走环境变量（容器启动时用）：
 *   NAV_DEMO_ACCOUNT=admin NAV_DEMO_PASSWORD=... node scripts/set-admin-password.mjs
 *
 * 连接参数与迁移脚本一致：优先 DATABASE_URL，其次 MYSQL_* 分项。
 * 注意：执行前必须先跑 migrate（019 之后才有 is_admin 字段）。
 */
import { randomBytes, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";

function arg(name, fallback = "") {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] ?? fallback : fallback;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function connectionOptions() {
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

async function main() {
  const account = arg("account", process.env.NAV_DEMO_ACCOUNT ?? "admin").trim();
  const password = arg("password", process.env.NAV_DEMO_PASSWORD ?? "");
  const name = arg("name", process.env.NAV_ADMIN_NAME ?? "站点管理员").trim();
  if (!account || !password) throw new Error("必须提供 --account 与 --password，或设置 NAV_DEMO_ACCOUNT/NAV_DEMO_PASSWORD");
  if (password.length < 12) throw new Error("密码至少 12 位，建议 20 位以上随机串");
  if (process.env.NODE_ENV === "production" && password === "demo1234") {
    throw new Error("生产环境禁止使用默认口令 demo1234，请在 .env 设置 NAV_DEMO_PASSWORD");
  }

  const conn = await mysql.createConnection(connectionOptions());

  try {
    const hash = hashPassword(password);
    const now = new Date();
    const [rows] = await conn.query("SELECT `id` FROM `nav_user` WHERE `username`=? LIMIT 1", [account]);
    if (rows.length) {
      await conn.query(
        "UPDATE `nav_user` SET `passwordHash`=?, `nickname`=?, `is_admin`='Y', `status`=1, `yn`=1, `updateTime`=?, `updateBy`='bootstrap' WHERE `id`=?",
        [hash, name, now, rows[0].id]
      );
      console.log(`[admin] 已重置 ${account} 的密码，并设为管理员`);
    } else {
      const id = `usr_admin_${randomBytes(8).toString("hex")}`;
      await conn.query(
        `INSERT INTO \`nav_user\` (\`id\`,\`provider\`,\`username\`,\`passwordHash\`,\`nickname\`,\`is_admin\`, \`status\`,
           \`createTime\`,\`createBy\`,\`updateTime\`,\`updateBy\`,\`yn\`)
         VALUES (?,?,?,?,?,'Y',1,?,?,?,?,1)`,
        [id, "password", account, hash, name, now, "bootstrap", now, "bootstrap"]
      );
      console.log(`[admin] 已创建管理员 ${account}（${id}）`);
    }

    // 公网站点不再保留可登录的 demo 账号；需要本地演示时用 compose 的 NAV_SHOW_DEMO
    if (account !== "demo") {
      await conn.query(
        "UPDATE `nav_user` SET `is_admin`='N', `yn`=0, `updateTime`=?, `updateBy`='bootstrap' WHERE `username`='demo'",
        [now]
      );
      console.log("[admin] 已停用 demo 账号（如存在）");
    }
  } finally {
    await conn.end();
  }
}

await main();
