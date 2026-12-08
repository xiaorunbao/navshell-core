import { getSettings } from "@/lib/settings";

/**
 * 引导状态接口：middleware 门禁（setup 未完成重定向 / License 域名拦截）的数据源。
 * 走 getSettings 的 60 秒缓存，几乎零成本；不含任何敏感信息（只有两个布尔/域名字段）。
 */
export async function GET() {
  const settings = await getSettings();
  return Response.json(
    { setupDone: settings.setupDone, licenseDomain: settings.licenseDomain },
    { headers: { "Cache-Control": "no-store" } }
  );
}
