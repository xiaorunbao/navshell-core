import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";
import { getRankedSites } from "@/lib/nav/repo";
import { StartView, type SampleEntry } from "@/components/start-view";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("免费起站与样品领取", settings),
    description: `${settings.brandName} 前端壳免费商用：3 分钟起站，100 条样品先试后买；数据包 508 条可售，保留署名、禁止转售。`,
    alternates: { canonical: "/start" },
  };
}

/**
 * 首屏与样品区共用同一批条目：只取前 8 条，描述截到 60 字控制首屏体积。
 * 读库失败（全新实例 / 库未就绪）时回落空数组，由组件渲染结构示意，页面不会白。
 */
async function loadSampleEntries(): Promise<SampleEntry[]> {
  try {
    const sites = await getRankedSites("hot", 8);
    return sites.map((site) => ({
      name: site.name,
      desc: (site.desc ?? "").trim().slice(0, 60) || "暂无描述",
      tag: site.tags[0] ?? "未分类",
    }));
  } catch (error) {
    console.error("[start] 样品预览读取失败，改用结构示意：", error);
    return [];
  }
}

/** G4 落地页：免费起站 → 领样品 → 看定价 → 下单，一条完整转化路径（域名后补）。 */
export default async function StartPage() {
  const [settings, samples] = await Promise.all([getSettings(), loadSampleEntries()]);
  return (
    <div className="pt-4">
      <StartView brandName={settings.brandName} samples={samples} />
    </div>
  );
}