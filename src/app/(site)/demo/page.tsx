import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";
import { getRankedSites } from "@/lib/nav/repo";
import { DemoView, type DemoEntry } from "@/components/demo-view";

/** 样品包里的单条结构，只取展示需要的字段 */
type PackageItem = {
  name?: string;
  desc?: string;
  host?: string;
  tags?: string[];
  categories?: string[];
};

/**
 * 样品来源优先级：交付物 > 站点库 > 空。
 * 先读样品包，让「在线试玩」看到的就是客户拿到的那 100 条；
 * 公开仓里不带 packages/，读不到就退回站点库，页面不会白。
 */
async function loadFromPackage(): Promise<DemoEntry[]> {
  try {
    const raw = await readFile(
      join(process.cwd(), "packages", "ai-tools-2026Q4", "sample-100.json"),
      "utf8"
    );
    const data = JSON.parse(raw) as { items?: PackageItem[] };
    return (data.items ?? [])
      .filter((item) => item.name)
      .map((item) => ({
        name: String(item.name),
        desc: (item.desc ?? "").trim(),
        host: item.host ?? "",
        tag: item.tags?.[0] ?? item.categories?.[0] ?? "未分类",
      }));
  } catch {
    return [];
  }
}

/** 回落：库里按热度取 100 条，字段口径与样品包一致 */
async function loadFromDb(): Promise<DemoEntry[]> {
  try {
    const sites = await getRankedSites("hot", 100);
    return sites.map((site) => ({
      name: site.name,
      desc: (site.desc ?? "").trim(),
      host: site.url ? site.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "",
      tag: site.tags[0] ?? "未分类",
    }));
  } catch (error) {
    console.error("[demo] 站点库读取失败：", error);
    return [];
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("100 条样品在线试玩", settings),
    description:
      "不用留联系方式，直接在网页里翻这 100 条站点样品：名称、一句话描述、主标签、域名。看完再决定要不要拿全量 508 条。",
    alternates: { canonical: "/demo" },
  };
}

/** 试玩页：把「样品长什么样」从下载 zip 提前到浏览器里，降低第一次决策的成本 */
export default async function DemoPage() {
  const [settings, packageEntries] = await Promise.all([getSettings(), loadFromPackage()]);
  const fromPackage = packageEntries.length > 0;
  const entries = fromPackage ? packageEntries : await loadFromDb();

  return (
    <div className="pt-4">
      <DemoView
        entries={entries}
        brandName={settings.brandName}
        sourceLabel={fromPackage ? "样品包 ai-tools-2026Q4 · 真实交付数据" : "当前站点库 · 按热度排序"}
      />
    </div>
  );
}