import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  countFavoritesOfSite,
  favoriteCounts,
  listUserFavoriteIds,
  setFavorite,
} from "@/lib/favorites";
import { siteExists } from "@/lib/nav/repo";

/**
 * 收藏读取：
 * - `?siteId=` 返回该站点真实收藏数（详情页「收藏 N」用）
 * - 否则返回当前用户收藏列表 + 全站站点收藏计数
 */
export async function GET(request: Request) {
  const siteId = new URL(request.url).searchParams.get("siteId");

  try {
    if (siteId) {
      if (!(await siteExists(siteId))) {
        return NextResponse.json({ error: "站点不存在" }, { status: 400 });
      }
      const count = await countFavoritesOfSite(siteId);
      return NextResponse.json(
        { ok: true, siteId, count },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const user = await getSessionUser();
    const [favorites, counts] = await Promise.all([
      user ? listUserFavoriteIds(user.id) : Promise.resolve([]),
      favoriteCounts(),
    ]);

    return NextResponse.json(
      { ok: true, favorites, counts, synced: Boolean(user) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[favorites] 读取失败：", error);
    return NextResponse.json(
      { ok: false, favorites: [], counts: {}, synced: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}

/** 收藏 / 取消收藏：必须登录，服务端落库，客户端本地列表做乐观更新。 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "登录后可同步收藏" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  const siteId = typeof payload.siteId === "string" ? payload.siteId : "";
  if (!siteId || !(await siteExists(siteId))) {
    return NextResponse.json({ error: "站点不存在" }, { status: 400 });
  }
  const on = payload.on !== false;

  try {
    const result = await setFavorite(user.id, siteId, on);
    const count = await countFavoritesOfSite(siteId);
    return NextResponse.json(
      { ok: true, ...result, count },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[favorites] 写入失败：", error);
    return NextResponse.json(
      { error: "收藏失败，请稍后重试" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
