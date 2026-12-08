import { NextResponse } from "next/server";
import { trackEvent, detectChannel } from "@/lib/analytics";
import { siteExists } from "@/lib/nav/repo";
import { checkPublicRateLimit } from "@/lib/public-rate-limit";
import { clientIpFromHeaders } from "@/lib/request-ip";

function clientIp(request: Request): string | null {
  return clientIpFromHeaders(request.headers);
}

/**
 * 详情页浏览（PV）上报：前端在详情视图挂载后轻量调用一次。
 * 埋点为旁路数据，写入失败不影响页面渲染。
 */
export async function POST(request: Request) {
  const ip = clientIp(request) ?? "unknown";
  const rate = checkPublicRateLimit("analytics-view", ip, 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "请求过于频繁" },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds ?? 60),
        },
      }
    );
  }

  let payload: { siteId?: unknown } = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  const siteId = typeof payload.siteId === "string" ? payload.siteId : "";
  if (!siteId || !(await siteExists(siteId))) {
    return NextResponse.json({ error: "站点不存在" }, { status: 400 });
  }

  const referer = request.headers.get("referer");
  const userAgent = request.headers.get("user-agent");
  void trackEvent({
    siteId,
    eventType: "view",
    channel: detectChannel(userAgent),
    referer,
    ip: clientIp(request),
    userAgent,
  });

  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
