import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";
import { notifyAlert } from "@/lib/alert";

/** 进程启动时刻：用来报 uptime，重启后归零可以直观看出「容器刚被拉起」。 */
const BOOT_AT = Date.now();

/**
 * 健康检查：给容器编排、运维脚本与外部监控用，不缓存。
 * - 库连着且能查：200，附带在线站点/区块数、迁移版本、审核积压、uptime，
 *   一眼分辨「空库 / 连不上 / 迁移没跑」；
 * - 库查不通：503，同时触发告警（NAV_ALERT_WEBHOOK，未配置则只记日志）。
 */
export async function GET() {
  const started = Date.now();
  try {
    const db = getDb();
    // 四组查询彼此独立，并联减少一次健康检查的总耗时
    // 注意 mysql2 的 execute 返回 [rows, fields]，这里一次解构到 rows
    const [[siteRows], [blockRows], [versionRows], [backlogRows]] = await Promise.all([
      db.execute("SELECT COUNT(*) AS `count` FROM `nav_site` WHERE `yn`=1 AND `status`=1"),
      db.execute("SELECT COUNT(*) AS `count` FROM `nav_block` WHERE `yn`=1 AND `status`=1"),
      // 迁移版本缺失（空表）不算故障：新库还没 baseline 时给 0，让运维看得出「要跑迁移」
      db.execute("SELECT MAX(`version`) AS `latest` FROM `nav_schema_version`"),
      db.execute(
        `SELECT
           (SELECT COUNT(*) FROM \`nav_site_submission\` WHERE \`status\` IN ('pending_payment','pending_review') AND \`yn\`=1) AS \`submissions\`,
           (SELECT COUNT(*) FROM \`nav_site_comment\` WHERE \`status\`=0 AND \`yn\`=1) AS \`hiddenComments\``
      ),
    ]);

    const count = (rows: unknown) => Number((rows as { count?: number }[])[0]?.count ?? 0);
    const backlog = (backlogRows as { submissions?: number; hiddenComments?: number }[])[0] ?? {};
    const latest = Number((versionRows as { latest?: number }[])[0]?.latest ?? 0);

    return NextResponse.json(
      {
        ok: true,
        db: "up",
        sites: count(siteRows),
        blocks: count(blockRows),
        schemaVersion: latest,
        moderation: {
          pendingSubmissions: Number(backlog.submissions ?? 0),
          hiddenComments: Number(backlog.hiddenComments ?? 0),
        },
        uptimeSec: Math.round((Date.now() - BOOT_AT) / 1000),
        latencyMs: Date.now() - started,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    logger.error("health.check.failed", error);
    // 不阻塞响应：告警与 503 并行，告警失败不影响健康检查本身的语义
    void notifyAlert("健康检查失败：数据库不可用", {
      host: process.env.HOSTNAME ?? "unknown",
    });
    return NextResponse.json(
      {
        ok: false,
        db: "down",
        // 只回错误摘要，不把连接串/凭据打到响应里
        error: error instanceof Error ? error.message.slice(0, 120) : "unknown",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
