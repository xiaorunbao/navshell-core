import { NextResponse } from "next/server";
import { getSitesByIds } from "@/lib/nav/repo";

const MAX_IDS = 48;

/** 按 id 批量取站点：书签 / AI 找站 / 快速预览都走这里，不再依赖全站快照。 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("ids")?.trim();
  if (!raw) {
    return NextResponse.json({ ok: false, error: "缺少参数 ids" }, { status: 400 });
  }
  const ids = raw.split(",").map((id) => id.trim()).filter(Boolean);
  if (!ids.length || ids.length > MAX_IDS) {
    return NextResponse.json({ ok: false, error: `ids 需为 1-${MAX_IDS} 个` }, { status: 400 });
  }

  const set = await getSitesByIds(ids);
  return NextResponse.json(
    { ok: true, total: set.sites.length, items: set.sites },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } }
  );
}
