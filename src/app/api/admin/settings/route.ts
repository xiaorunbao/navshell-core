import { adminJson, requireAdminApi } from "@/lib/admin-guard";
import { getSettings, listRawSettings, saveSettings } from "@/lib/settings";
import { isValidLicenseDomain } from "@/lib/license";

/** 当前配置：原始键值（含 remark）+ 解析后的强类型对象，后台设置页一次拉齐。 */
export async function GET() {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const [raw, resolved] = await Promise.all([listRawSettings(), getSettings()]);
    return adminJson({ ok: true, raw, resolved });
  } catch (error) {
    console.error("[admin/settings] 读取失败：", error);
    return adminJson({ ok: false, error: "读取失败" }, 500);
  }
}

/**
 * 批量写入：body.values 是 keyName → value 的键值对。
 * 只放行 SETTING_KEYS 白名单键；写入后 revalidateTag("nav-setting") 立即生效。
 */
export async function POST(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  let body: { values?: Record<string, unknown> };
  try {
    body = (await request.json()) as { values?: Record<string, unknown> };
  } catch {
    return adminJson({ ok: false, error: "请求体不是合法 JSON" }, 400);
  }

  const values = body.values ?? {};
  // 授权域名只接受裸域名（可带子域），带协议/路径/端口的一律拒绝，避免配错把全站锁死
  const licenseDomain = values["license.domain"];
  if (licenseDomain !== undefined && !isValidLicenseDomain(String(licenseDomain))) {
    return adminJson({ ok: false, error: "授权域名只填裸域名，例如 nav.example.com（不要带 http:// 或路径）" }, 400);
  }

  // 金额类配置做个轻校验：非空必须是正数，避免把后台价格写成乱码
  for (const key of [
    "payment.amount",
    "pricing.sku.standard",
    "pricing.sku.subscribe",
    "pricing.sku.custom",
    "pricing.sku.deploy",
  ]) {
    const value = values[key];
    if (value !== undefined && value !== "" && !(Number(value) > 0)) {
      return adminJson({ ok: false, error: "金额必须是正数" }, 400);
    }
  }

  try {
    const result = await saveSettings(
      Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, String(value ?? "")])
      )
    );
    return adminJson(result, result.ok ? 200 : 400);
  } catch (error) {
    console.error("[admin/settings] 写入失败：", error);
    return adminJson({ ok: false, error: "写入失败" }, 500);
  }
}
