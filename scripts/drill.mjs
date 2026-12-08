/**
 * 交付演练（一键把「交付前必须验证的事」跑一遍并出报告）
 *
 *   node scripts/drill.mjs                     # 非破坏性演练（默认）
 *   node scripts/drill.mjs --base http://localhost:8080
 *   node scripts/drill.mjs --restore           # 额外做一次真实恢复（会清空当前库！）
 *
 * 为什么单独做成脚本：交付前靠人照着文档逐条敲命令，一定会漏；
 * 这里把「服务活着 / 迁移对齐 / 冒烟 / 备份可产 / 备份可读」四件事变成一条命令，
 * 产物写 docs/delivery/drill-report-<时间戳>.md，可直接附在交付邮件里。
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const BASE = option("base", process.env.SMOKE_BASE ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const RESTORE = args.includes("--restore");
const ROOT = process.cwd();
const REPORT_DIR = path.join(ROOT, "docs", "delivery");

/** 每一步统一记一份结果，最后一起渲染成报告与退出码 */
const steps = [];
let failed = 0;

function record(name, ok, evidence) {
  steps.push({ name, ok, evidence });
  if (!ok) failed += 1;
  console.log(`${ok ? "✓" : "✗"} ${name}｜${evidence}`);
}

/** 跑一条子进程命令，返回 { status, output }；命令不存在也要给出可读证据。 */
function run(command, commandArgs = [], envOverrides = {}) {
  const result = spawnSync(command, commandArgs, {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 300_000,
    // 冒烟的地址要跟演练目标一致，否则测的是 3000 而不是被测环境
    env: { ...process.env, ...envOverrides },
  });
  const raw = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  // raw 供统计（如冒烟的实际断言条数），output 只留末尾几行做证据，避免报告被日志灌满
  return { status: result.status ?? 1, raw, output: raw.split("\n").slice(-6).join(" / ") };
}

/** 1) 服务探活：health 必须 ok 且带计数（空库/连不上都会在这里暴露） */
async function checkHealth() {
  try {
    const response = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(5000) });
    const body = await response.json();
    record(
      "服务探活 /api/health",
      response.status === 200 && body?.ok === true,
      `status=${response.status} sites=${body?.sites} schema=${body?.schemaVersion}`
    );
  } catch (error) {
    record("服务探活 /api/health", false, `请求失败：${String(error?.message ?? error)}`);
  }
}

/** 2) 迁移台账：status 必须全部 applied（有 pending 说明交付包版本对不上） */
function checkMigrations() {
  const { status, output } = run("node", ["scripts/migrate.mjs", "status"]);
  const pending = /pending/i.test(output);
  record("迁移台账对齐", status === 0 && !pending, output.slice(-160) || "无输出");
}

/** 3) 冒烟：完整 30+ 条关键路径（页面体积、接口、权限都在里面） */
function checkSmoke() {
  const { status, raw, output } = run("node", ["scripts/smoke.mjs"], { SMOKE_BASE: BASE });
  const passed = status === 0;
  const checks = raw.split("\n").filter((line) => line.startsWith("✓")).length;
  record("冒烟门禁", passed, passed ? `${checks} 项断言通过` : output.slice(-160));
}

/** 4) 备份：能产出一份 SQL 且文件够大（0 字节通常意味着连库失败后被静默跳过） */
function checkBackup() {
  const { status, output } = run("node", ["scripts/backup.mjs", "--keep", "3"]);
  if (status !== 0) {
    record("数据库备份", false, output.slice(-160));
    return null;
  }
  const backupDir = path.join(ROOT, "backups");
  const latest = readdirSync(backupDir)
    .filter((name) => name.endsWith(".sql"))
    .map((name) => ({ name, mtime: statSync(path.join(backupDir, name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)[0];
  if (!latest) {
    record("数据库备份", false, "backups/ 下没有 .sql 产物");
    return null;
  }
  const file = path.join(backupDir, latest.name);
  const sizeKb = Math.round(statSync(file).size / 1024);
  record("数据库备份", sizeKb > 50, `${latest.name}（${sizeKb}KB）`);
  return file;
}

/** 5) 备份可读：不还原也能验证内容完整（表数与关键表都在，避免拿个空壳去交付） */
function checkBackupContent(file) {
  if (!file || !existsSync(file)) {
    record("备份内容可读", false, "无可用备份文件");
    return;
  }
  const sql = readFileSync(file, "utf8");
  const tables = (sql.match(/CREATE TABLE `/g) ?? []).length;
  const hasCore = sql.includes("CREATE TABLE `nav_site`") && sql.includes("CREATE TABLE `nav_setting`");
  record("备份内容可读", tables >= 15 && hasCore, `${tables} 张表 / 含核心表=${hasCore}`);
}

/** 6) 可选：真实恢复演练（会清空当前库，必须显式 --restore 才执行） */
function checkRestore(file) {
  if (!RESTORE) {
    record("真实恢复演练", true, "跳过（未加 --restore）");
    return;
  }
  if (!file) {
    record("真实恢复演练", false, "没有可恢复的备份文件");
    return;
  }
  const { status, output } = run("node", ["scripts/restore.mjs", "--file", file, "--yes"]);
  record("真实恢复演练", status === 0, output.slice(-160));
}

/** 渲染 Markdown 报告：交付邮件里附这一份就够，别让人再翻终端历史 */
function writeReport() {
  mkdirSync(REPORT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const file = path.join(REPORT_DIR, `drill-report-${stamp}.md`);
  const lines = [
    `# 交付演练报告 ${stamp}`,
    "",
    `- 目标环境：${BASE}`,
    `- 执行时间：${new Date().toISOString()}`,
    `- 结果：${failed === 0 ? "✅ 全部通过" : `❌ ${failed} 项未通过`}`,
    "",
    "| 步骤 | 结果 | 证据 |",
    "| --- | --- | --- |",
    ...steps.map((step) => `| ${step.name} | ${step.ok ? "通过" : "未通过"} | ${String(step.evidence).replace(/\|/g, "\\|")} |`),
    "",
  ];
  writeFileSync(file, lines.join("\n"), "utf8");
  return file;
}

async function main() {
  console.log(`交付演练开始：${BASE}${RESTORE ? "（含真实恢复，会清空当前库）" : ""}\n`);
  await checkHealth();
  checkMigrations();
  checkSmoke();
  const backupFile = checkBackup();
  checkBackupContent(backupFile);
  checkRestore(backupFile);
  // 恢复后必须复查：数据回灌成功不代表服务还能跑，这一步也进报告
  if (RESTORE) await checkHealth();
  const report = writeReport();
  console.log(`\n报告：${report}`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("演练执行异常：", error);
  process.exit(1);
});
