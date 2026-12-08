import { NextResponse } from "next/server";
import { getRankedSites } from "@/lib/nav/repo";

const METRICS = ["views", "likes", "hot"] as const;

/** 侧栏网址榜 / 榜单页共用：只给前 N 条，不再把全站站点发给浏览器。 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const metricRaw = url.searchParams.get("metric") ?? "views";
  const metric = METRICS.includes(metricRaw as (typeof METRICS)[number])
    ? (metricRaw as (typeof METRICS)[number])
    : "views";
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw === null ? 6 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 60) {
    return NextResponse.json({ ok: false, error: "limit 需在 1-60 之间" }, { status: 400 });
  }

  const items = await getRankedSites(metric, limit);
  return NextResponse.json(
    { ok: true, metric, limit, total: items.length, items },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } }
  );
}
