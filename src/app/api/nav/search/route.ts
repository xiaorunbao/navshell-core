import { NextResponse } from "next/server";
import { searchSitesPage } from "@/lib/nav/repo";

/** T2-2：服务端搜索（LIKE + 标签过滤），替代浏览器里遍历全站快照。 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const tag = url.searchParams.get("tag")?.trim() ?? "";
  if (!q && !tag) {
    return NextResponse.json({ ok: false, error: "q 与 tag 至少给一个" }, { status: 400 });
  }
  if (q.length > 60) {
    return NextResponse.json({ ok: false, error: "q 最长 60 字符" }, { status: 400 });
  }

  const pageRaw = url.searchParams.get("page");
  const sizeRaw = url.searchParams.get("size");
  const page = pageRaw === null ? 0 : Number(pageRaw);
  const size = sizeRaw === null ? 12 : Number(sizeRaw);
  if (!Number.isInteger(page) || page < 0 || !Number.isInteger(size) || size < 1 || size > 48) {
    return NextResponse.json({ ok: false, error: "page 需为非负整数，size 需在 1-48 之间" }, { status: 400 });
  }

  const data = await searchSitesPage({ q, tag, blockKey: url.searchParams.get("key") ?? undefined, page, size });
  return NextResponse.json(
    { ok: true, q, tag, page, size, total: data.total, items: data.items },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } }
  );
}
