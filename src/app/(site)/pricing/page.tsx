import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";
import { listPricingSkus } from "@/lib/pricing";
import { PricingView } from "@/components/pricing-view";

/**
 * 公开版定价页（导出时替换私有实现，路径与 props 不变）。
 *
 * 与私有版的差别：去掉了商业化开关的门禁。
 * 私有版在 COMMERCE_ENABLED 关闭时整页 404（备案期不露在售页面）；
 * 公开版这一页已经不是"在售页"，而是"报价单生成器"，任何时候都该能打开——
 * 否则配套的 pricing-view 覆盖件永远走不到。
 */

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("服务与报价", settings),
    description: `${settings.brandName} 源码免费，服务按需报价：标品、订阅、定制采集、代部署四档，可一键生成报价单。`,
    alternates: { canonical: "/pricing" },
  };
}

export default async function PricingPage() {
  const settings = await getSettings();
  return (
    <div className="pt-4">
      <PricingView skus={listPricingSkus(settings)} brandName={settings.brandName} payee={settings.paymentPayee} />
    </div>
  );
}