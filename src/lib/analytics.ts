import { randomBytes } from "node:crypto";
import { getDb } from "./db";
import { isBotUserAgent } from "./bot";
import { HEAT_FORMULA, HEAT_MIN_RANKED_SITES, type HeatMode } from "./nav/view";

export type AnalyticsEventType = "visit" | "view";
export type AnalyticsChannel = "desktop" | "mobile";

export type TrackEventInput = {
  siteId: string;
  eventType: AnalyticsEventType;
  channel?: AnalyticsChannel | null;
  referer?: string | null;
  ip?: string | null;
  userAgent?: string | null;
};

export type SiteTrendPoint = {
  date: string;
  visits: number;
  views: number;
};

export type SiteChannelPoint = {
  date: string;
  desktop: number;
  mobile: number;
  total: number;
};

export type PeriodRank = {
  siteId: string;
  count: number;
};

export type SiteTotals = {
  visits: number;
  views: number;
};

/** 按 User-Agent 粗判访问终端。 */
export function detectChannel(userAgent?: string | null): AnalyticsChannel {
  const ua = (userAgent ?? "").toLowerCase();
  return /mobile|android|iphone|ipad|ipod|phone/.test(ua) ? "mobile" : "desktop";
}

function localDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * 进程内去重：同一 ip + siteId 在 60 秒内只记一次 visit。
 * 单人维护的小站不值得上 Redis；进程重启丢窗口可接受（最多多记一条）。
 */
const VISIT_DEDUPE_WINDOW_MS = 60_000;
const VISIT_DEDUPE_MAX = 5000;
const recentVisits = new Map<string, number>();

function shouldRecordVisit(ip: string | undefined, siteId: string): boolean {
  // 没有 ip（本地/内网未透传）就不去重，避免把人肉点击也吞掉
  if (!ip) return true;
  const key = `${ip}|${siteId}`;
  const now = Date.now();
  const last = recentVisits.get(key);
  if (last && now - last < VISIT_DEDUPE_WINDOW_MS) return false;
  recentVisits.set(key, now);
  // 简单清理：超过容量就丢掉最老的一半，防止 Map 无限增长
  if (recentVisits.size > VISIT_DEDUPE_MAX) {
    const half = [...recentVisits.entries()].sort((a, b) => a[1] - b[1]).slice(0, VISIT_DEDUPE_MAX / 2);
    for (const [k] of half) recentVisits.delete(k);
  }
  return true;
}

/**
 * 记录一次站点访问事件：写明细表并累加当日聚合。
 * 埋点属于旁路数据，写入失败只记服务端日志，不阻断跳转 / 浏览主流程。
 */
export async function trackEvent(input: TrackEventInput): Promise<void> {
  if (!input.siteId) return;
  // 爬虫、采集脚本与空 UA 不计入统计，避免污染榜单与趋势。
  if (isBotUserAgent(input.userAgent)) return;
  // 同一 IP 连点：60 秒窗口内只记一次（前端可绕过，所以去重必须放服务端）
  if (input.eventType === "visit" && !shouldRecordVisit(input.ip ?? undefined, input.siteId)) return;
  try {
    const now = new Date();
    const eventId = `evt_${randomBytes(12).toString("hex")}`;
    await getDb().execute(
      `INSERT INTO \`nav_site_event\` (
         \`id\`, \`siteId\`, \`eventType\`, \`channel\`, \`referer\`, \`ip\`,
         \`userAgent\`, \`createTime\`, \`createBy\`, \`updateTime\`, \`updateBy\`, \`yn\`
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'analytics', ?, 'analytics', 1)`,
      [
        eventId,
        input.siteId,
        input.eventType,
        input.channel ?? null,
        input.referer ?? null,
        input.ip ?? null,
        input.userAgent ?? null,
        now,
        now,
      ]
    );

    const dailyColumn =
      input.eventType === "visit" ? "visitCount" : "viewCount";
    await getDb().execute(
      `INSERT INTO \`nav_site_daily\` (
         \`id\`, \`siteId\`, \`statDate\`, \`${dailyColumn}\`,
         \`createTime\`, \`createBy\`, \`updateTime\`, \`updateBy\`, \`yn\`
       ) VALUES (?, ?, CURDATE(), 1, NOW(), 'analytics', NOW(), 'analytics', 1)
       ON DUPLICATE KEY UPDATE
         \`${dailyColumn}\` = \`${dailyColumn}\` + 1,
         \`updateTime\` = NOW(),
         \`updateBy\` = 'analytics'`,
      [`day_${randomBytes(10).toString("hex")}`, input.siteId]
    );
  } catch (error) {
    console.error(
      "[analytics] trackEvent 写入失败：",
      error instanceof Error ? error.message : error
    );
  }
}

/** 取某站点近 N 天的逐日趋势（无数据的日期补 0）。 */
export async function getSiteTrend(
  siteId: string,
  days = 30
): Promise<SiteTrendPoint[]> {
  const since = new Date();
  since.setDate(since.getDate() - days + 1);
  const [rows] = await getDb().execute(
    `SELECT \`statDate\`, \`visitCount\`, \`viewCount\`
     FROM \`nav_site_daily\`
     WHERE \`siteId\` = ? AND \`statDate\` >= ?
     ORDER BY \`statDate\` ASC`,
    [siteId, localDate(since)]
  );

  const byDate = new Map<string, { visits: number; views: number }>();
  for (const row of rows as Array<{
    statDate: Date | string;
    visitCount: number;
    viewCount: number;
  }>) {
    const date =
      typeof row.statDate === "string"
        ? row.statDate.slice(0, 10)
        : localDate(new Date(row.statDate));
    byDate.set(date, {
      visits: Number(row.visitCount) || 0,
      views: Number(row.viewCount) || 0,
    });
  }

  const points: SiteTrendPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = localDate(d);
    const fallback = byDate.get(date) ?? { visits: 0, views: 0 };
    points.push({ date, ...fallback });
  }
  return points;
}

/** 按终端渠道（PC / 移动端）聚合近 N 天点击量，补零返回；合计 = PC + 移动。 */
export async function getSiteChannelTrend(
  siteId: string,
  days = 30
): Promise<SiteChannelPoint[]> {
  const since = new Date();
  since.setDate(since.getDate() - days + 1);
  const [rows] = await getDb().execute(
    `SELECT DATE(\`createTime\`) AS \`d\`, \`channel\`, COUNT(*) AS \`c\`
     FROM \`nav_site_event\`
     WHERE \`siteId\` = ? AND \`eventType\` = 'visit' AND \`createTime\` >= ?
     GROUP BY DATE(\`createTime\`), \`channel\``,
    [siteId, localDate(since)]
  );

  const byDate = new Map<string, { desktop: number; mobile: number }>();
  for (const row of rows as Array<{
    d: Date | string;
    channel: string | null;
    c: number;
  }>) {
    const date =
      typeof row.d === "string" ? row.d.slice(0, 10) : localDate(new Date(row.d));
    const entry = byDate.get(date) ?? { desktop: 0, mobile: 0 };
    if (row.channel === "mobile") entry.mobile += Number(row.c) || 0;
    else entry.desktop += Number(row.c) || 0;
    byDate.set(date, entry);
  }

  const points: SiteChannelPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = localDate(d);
    const entry = byDate.get(date) ?? { desktop: 0, mobile: 0 };
    points.push({
      date,
      desktop: entry.desktop,
      mobile: entry.mobile,
      total: entry.desktop + entry.mobile,
    });
  }
  return points;
}

export type RankPeriod = "day" | "week" | "month" | "total";

/** 按周期统计站点点击（visit）量，降序返回。供排行榜榜单数据源使用。 */
export async function getPeriodRankings(
  period: RankPeriod
): Promise<PeriodRank[]> {
  let since: Date | null = null;
  if (period === "day") since = new Date();
  else if (period === "week") {
    since = new Date();
    since.setDate(since.getDate() - 7);
  } else if (period === "month") {
    since = new Date();
    since.setDate(since.getDate() - 30);
  }

  const params: (string | Date)[] = [];
  const where = "`eventType` = 'visit'";
  if (since) {
    params.push(localDate(since));
  }

  const [rows] = await getDb().execute(
    `SELECT \`siteId\`, COUNT(*) AS \`count\`
     FROM \`nav_site_event\`
     WHERE ${where}${since ? " AND `createTime` >= ?" : ""}
     GROUP BY \`siteId\`
     ORDER BY \`count\` DESC`,
    params
  );

  return (rows as Array<{ siteId: string; count: number }>).map((row) => ({
    siteId: row.siteId,
    count: Number(row.count) || 0,
  }));
}

/** 取某站点累计点击与浏览量。 */
export async function getSiteTotals(siteId: string): Promise<SiteTotals> {
  const [rows] = await getDb().execute(
    `SELECT COALESCE(SUM(\`visitCount\`), 0) AS \`visits\`,
            COALESCE(SUM(\`viewCount\`), 0) AS \`views\`
     FROM \`nav_site_daily\`
     WHERE \`siteId\` = ?`,
    [siteId]
  );
  const row = (rows as Array<{ visits: number; views: number }>)[0];
  return {
    visits: Number(row?.visits) || 0,
    views: Number(row?.views) || 0,
  };
}

/**
 * 热度口径（T1-3，服务端实现；公式与阈值都定义在 `lib/nav/view.ts`，此处只做查库）
 *
 * live     ：近 7 日有访客的站点数 ≥ `HEAT_MIN_RANKED_SITES`，榜单按 visit + fav*3 排名。
 * recommend：覆盖不足时退回 `isHot DESC, sort ASC` 的编辑推荐序，页面不展示任何计数。
 *
 * 判定不看 nav_site.views（那是导入来的展示数，可能只有一个站点非零），只看真实事件。
 */

/** 当前是否有可用的埋点数据（近 7 日有 visit 的站点数是否达到榜单门槛）。 */
export async function getHeatMode(): Promise<HeatMode> {
  const [rows] = await getDb().execute(
    `SELECT COUNT(DISTINCT \`siteId\`) AS \`covered\` FROM \`nav_site_event\`
     WHERE \`eventType\` = 'visit'
       AND \`createTime\` >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [HEAT_FORMULA.visitWindowDays]
  );
  return Number((rows as Array<{ covered: number }>)[0]?.covered ?? 0) >= HEAT_MIN_RANKED_SITES
    ? "live"
    : "recommend";
}

/** 近 7 日每站点 visit 次数，供榜单按 heat = visit + fav*3 排序。 */
export async function getVisitCounts7d(): Promise<Map<string, number>> {
  const [rows] = await getDb().execute(
    `SELECT \`siteId\`, COUNT(*) AS \`c\` FROM \`nav_site_event\`
     WHERE \`eventType\` = 'visit' AND \`createTime\` >= DATE_SUB(NOW(), INTERVAL ? DAY)
     GROUP BY \`siteId\``,
    [HEAT_FORMULA.visitWindowDays]
  );
  const map = new Map<string, number>();
  for (const row of rows as Array<{ siteId: string; c: number }>) {
    map.set(row.siteId, Number(row.c) || 0);
  }
  return map;
}

