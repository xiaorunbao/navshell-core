import { NextResponse } from "next/server";
import { checkPublicRateLimit } from "@/lib/public-rate-limit";
import { clientIpFromHeaders } from "@/lib/request-ip";

/**
 * 公开版埋点入口（导出时替换云端实现，路径不变）。
 *
 * 差别只有一个：不写漏斗表。公开版没有漏斗看板，收下事件也没有人看，
 * 但前端仍然会打这个请求——所以保留接口、保留限流与白名单，只把落库去掉，
 * 免得页面控制台一堆 404。
 *
 * 想自己统计的话，把下面这行换成写自己的表即可。
 */
const PUBLIC_EVENTS = new Set(["start_view", "lead_form_start", "lead_form_abandon"]);

export async function POST(request: Request) {
  const ip = clientIpFromHeaders(request.headers) ?? "unknown";
  const rate = checkPublicRateLimit("funnel-view", ip, 120, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ ok: false }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const event = body.event;
  if (typeof event !== "string" || !PUBLIC_EVENTS.has(event)) {
    return NextResponse.json({ ok: false, error: "未知事件" }, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}