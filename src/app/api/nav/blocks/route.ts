import { NextResponse } from "next/server";
import { getBlockPage } from "@/lib/nav/repo";

/** T2-2：区块分页接口，长尾数据只走这里，不再全量下发到浏览器。 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const key = url.searchParams.get("key")?.trim();
  if (!key) {
    return NextResponse.json({ ok: false, error: "缺少参数 key" }, { status: 400 });
  }

  const pageRaw = url.searchParams.get("page");
  const sizeRaw = url.searchParams.get("size");
  const page = pageRaw === null ? 0 : Number(pageRaw);
  const size = sizeRaw === null ? 24 : Number(sizeRaw);
  if (!Number.isInteger(page) || page < 0 || !Number.isInteger(size) || size < 1 || size > 48) {
    return NextResponse.json({ ok: false, error: "page 需为非负整数，size 需在 1-48 之间" }, { status: 400 });
  }

  const data = await getBlockPage(key, {
    page,
    size,
    sub: url.searchParams.get("sub") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
    // 次级页面板 key 只在 surface='secondary' 下存在，调用方需要显式声明
    surface: url.searchParams.get("surface") === "secondary" ? "secondary" : "home",
  });

  if (!data.block) {
    return NextResponse.json({ ok: false, error: `区块不存在：${key}` }, { status: 400 });
  }

  return NextResponse.json(
    { ok: true, block: data.block, page, size, total: data.total, items: data.items },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } }
  );
}
