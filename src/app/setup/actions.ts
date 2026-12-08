"use server";

import { redirect } from "next/navigation";
import { isValidLicenseDomain } from "@/lib/license";
import { saveSettings } from "@/lib/settings";

export type SetupFormState = { error?: string };

function text(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * 初始化向导提交（T3-5）：品牌信息 + 付费开关 + 授权域名一次性写入 nav_setting，
 * 最后落 setup.done=1 关闭向导。成功后 redirect 回首页（middleware 门禁随即放行全站）。
 */
export async function completeSetup(
  _prev: SetupFormState,
  formData: FormData
): Promise<SetupFormState> {
  // 防御纵深：middleware 已校验一次，这里再校验，避免 Server Action 被直接重放
  const expectedToken = process.env.NAV_SETUP_TOKEN?.trim() ?? "";
  if (expectedToken) {
    const provided = text(formData.get("setupToken"));
    if (provided !== expectedToken) return { error: "初始化口令无效" };
  }

  const brandName = text(formData.get("brandName"));
  if (!brandName) return { error: "品牌名不能为空" };

  const themePrimary = text(formData.get("themePrimary"));
  if (themePrimary && !/^#[0-9a-fA-F]{6}$/.test(themePrimary)) {
    return { error: "主题主色必须是 #RRGGBB 格式" };
  }

  const amount = text(formData.get("paymentAmount"));
  if (amount && !(Number(amount) > 0)) return { error: "付费价格必须是正数" };

  const siteUrl = text(formData.get("siteUrl"));
  if (siteUrl && !/^https?:\/\//i.test(siteUrl)) {
    return { error: "站点根地址必须以 http:// 或 https:// 开头" };
  }

  const licenseDomain = text(formData.get("licenseDomain")).toLowerCase();
  if (!isValidLicenseDomain(licenseDomain)) {
    return { error: "授权域名格式不正确（只填裸域名，不要带协议/端口/路径）" };
  }

  const result = await saveSettings({
    "brand.name": brandName,
    "brand.upper": text(formData.get("brandUpper")) || brandName.toUpperCase(),
    "brand.title": text(formData.get("brandTitle")) || brandName,
    "brand.description": text(formData.get("brandDescription")),
    "site.url": siteUrl,
    "theme.primary": themePrimary || "#f1404b",
    "site.icp": text(formData.get("icp")),
    "payment.enabled": formData.get("paymentEnabled") === "on" ? "true" : "false",
    "payment.amount": amount || "199",
    "license.domain": licenseDomain,
    // 最后写：整个事务（逐键 upsert）成功后才关闭向导
    "setup.done": "1",
  });

  if (!result.ok) return { error: result.error ?? "保存失败，请重试" };
  redirect("/");
}
