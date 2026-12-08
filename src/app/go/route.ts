import { NextResponse } from "next/server";
import { trackEvent, detectChannel } from "@/lib/analytics";
import { resolveSiteByUrl } from "@/lib/nav/repo";
import { clientIpFromHeaders } from "@/lib/request-ip";

function clientIp(request: Request): string | null {
  return clientIpFromHeaders(request.headers);
}

/**
 * 出站链接中转：白名单校验（按 urlKey 反查库内站点）后 302 到目标站，并旁路记录 visit 埋点。
 * - 未收录的地址一律 404，不做开放重定向，避免被拿去做钓鱼跳板；
 * - 反查自身失败时也失败关闭（503），库不可用不等于放开闸门；
 * - 埋点写入失败不阻断跳转。
 */
export async function GET(request: Request) {
  const target = new URL(request.url).searchParams.get("url");

  if (!target) {
    return NextResponse.json({ error: "缺少跳转地址" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return NextResponse.json({ error: "跳转地址不合法" }, { status: 400 });
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json({ error: "仅支持 http/https 链接" }, { status: 400 });
  }

  let site: { id: string; slug: string } | null = null;
  try {
    site = await resolveSiteByUrl(target);
  } catch (error) {
    console.error("[go] 站点反查失败：", error);
    return NextResponse.json({ error: "站点校验失败" }, { status: 503 });
  }

  if (!site) {
    return NextResponse.json({ error: "站点未收录，禁止跳转" }, { status: 404 });
  }

  // 埋点异步执行且失败只记日志：统计丢了可以补，跳转不能断
  trackEvent({
    siteId: site.id,
    eventType: "visit",
    channel: detectChannel(request.headers.get("user-agent")),
    referer: request.headers.get("referer"),
    ip: clientIp(request),
    userAgent: request.headers.get("user-agent"),
  }).catch((error) => console.error("[go] 埋点失败，不阻断跳转：", error));

  return NextResponse.redirect(parsed.toString(), { status: 302 });
}
