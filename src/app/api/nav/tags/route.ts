import { NextResponse } from "next/server";
import { getTopTags } from "@/lib/nav/repo";

/** 热门标签云：详情页标签墙用，避免为 40 个标签把全站站点挂到客户端。 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw === null ? 40 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 120) {
    return NextResponse.json({ ok: false, error: "limit 需在 1-120 之间" }, { status: 400 });
  }
  const items = await getTopTags(limit);
  return NextResponse.json(
    { ok: true, total: items.length, items },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } }
  );
}
