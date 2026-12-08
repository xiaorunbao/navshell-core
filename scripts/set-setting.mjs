#!/usr/bin/env node
/**
 * 直接写一行站点配置（不依赖后台登录，适合部署脚本里用）。
 *
 * 用法（宿主机连 compose 暴露的 127.0.0.1:3307）：
 *   MYSQL_HOST=127.0.0.1 MYSQL_PORT=3307 MYSQL_PASSWORD='***' \
 *     node scripts/set-setting.mjs site.url https://autonav.de5.net:8443
 *
 * 也可以直接用连接串：
 *   DATABASE_URL='mysql://nav_app:***@127.0.0.1:3307/nav' \
 *     node scripts/set-setting.mjs site.url https://autonav.de5.net:8443
 *
 * 注意：应用侧 getSettings 有 60 秒缓存、页面有 ISR，写完重启 web 容器最稳。
 */
import mysql from "mysql2/promise";

const [keyName, value] = process.argv.slice(2);

if (!keyName || value === undefined) {
  console.error("用法：node scripts/set-setting.mjs <键名> <值>");
  console.error("示例：node scripts/set-setting.mjs site.url https://autonav.de5.net:8443");
  process.exit(1);
}

// 键名形如 site.url / brand.name：只允许点分层级，避免拼出奇怪的键
if (!/^[a-zA-Z]+(\.[a-zA-Z]+)+$/.test(keyName)) {
  console.error(`键名不合法：${keyName}（应形如 site.url）`);
  process.exit(1);
}

const uri = process.env.DATABASE_URL;
// mysql2 支持直接传连接串；没有连接串时按离散环境变量组装
const connection = await mysql.createConnection(
  uri
    ? uri
    : {
        host: process.env.MYSQL_HOST ?? "127.0.0.1",
        port: Number(process.env.MYSQL_PORT ?? 3307),
        user: process.env.MYSQL_USER ?? "nav_app",
        password: process.env.MYSQL_PASSWORD ?? "nav_app_pwd",
        database: process.env.MYSQL_DATABASE ?? "nav",
        charset: "utf8mb4",
      }
);

try {
  const [rows] = await connection.execute(
    "SELECT `value` FROM `nav_setting` WHERE `keyName` = ? LIMIT 1",
    [keyName]
  );
  const before = rows[0]?.value ?? "(未设置)";

  await connection.execute(
    `INSERT INTO \`nav_setting\` (\`keyName\`, \`value\`, \`yn\`) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE \`value\` = VALUES(\`value\`), \`yn\` = 1, \`updateTime\` = CURRENT_TIMESTAMP`,
    [keyName, String(value)]
  );

  console.log(`${keyName}: ${before} → ${value}`);
  console.log("已写入。重启 web 容器可立即生效：docker compose ... restart web");
} finally {
  await connection.end();
}