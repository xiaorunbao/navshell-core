import type { MetadataRoute } from "next";
import { getShellCached } from "@/lib/nav/cache";
import { listSiteSlugs, getTopTags } from "@/lib/nav/repo";
import { getSettings, siteBaseUrl } from "@/lib/settings";
import { COMMERCE_ENABLED } from "@/lib/commerce";

/**
 * 强制运行时生成：构建期 compose 的 build arg 里 APP_URL 与运行期 .env 不一定相同
 * （测试期只有 8443 可达），预渲染会在镜像里固化一份错误端口的 sitemap。
 * sitemap 只有爬虫抓，每次现算三个小查询，代价可忽略。
 */
export const dynamic = "force-dynamic";

/**
 * 动态 sitemap：固定页 + 分类页 + 热门标签 + 全部在线站点详情页。
 * 每次生成少量 SQL，全量 slug 直出；1 小时刷新足够，站点增删不需要秒级生效。
 * 根地址取自 nav_setting 的 site.url，交付换域名/换端口不用改代码。
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSettings();
  const base = siteBaseUrl(settings);
  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/rankings`, changeFrequency: "daily", priority: 0.7 },
    // 试玩页与开源说明是转化入口，和首页同频更新
    { url: `${base}/demo`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/open`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/iotags`, changeFrequency: "daily", priority: 0.6 },
    { url: `${base}/secondary`, changeFrequency: "weekly", priority: 0.6 },
    // 定价页只在商业化开启时进地图：关闭时该 URL 是 404，不该出现在 sitemap 里
    ...(COMMERCE_ENABLED
      ? [{ url: `${base}/pricing`, changeFrequency: "weekly" as const, priority: 0.7 }]
      : []),
    { url: `${base}/about`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/submit`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const [shell, sites, tags] = await Promise.all([
      getShellCached(),
      listSiteSlugs(),
      getTopTags(60),
    ]);

    // 静态页/分类页/标签页没有自己的更新时间，用全站最新站点变更时间兜底，
    // 既给了 lastmod，也不会像 new Date() 那样每次请求都变。
    const newest = sites.reduce<Date | null>((acc, site) => {
      const t = site.updatedAt ?? null;
      return t && (!acc || t > acc) ? t : acc;
    }, null);

    // 分类聚合页：每个区块都是长尾入口
    const blockEntries: MetadataRoute.Sitemap = shell.blocks
      .filter((block) => block.layout === "site")
      .map((block) => ({
        url: `${base}/blocks/${encodeURIComponent(block.id)}`,
        lastModified: newest ?? undefined,
        changeFrequency: "daily" as const,
        priority: 0.7,
      }));

    // 标签聚合页：只收前 60 个高频标签，避免把稀疏标签也塞进地图
    const tagEntries: MetadataRoute.Sitemap = tags.map((tag) => ({
      url: `${base}/tags/${encodeURIComponent(tag.tag)}`,
      lastModified: newest ?? undefined,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }));

    return [
      ...staticEntries.map((entry) => ({ ...entry, lastModified: newest ?? undefined })),
      ...blockEntries,
      ...tagEntries,
      ...sites.map((site) => ({
        url: `${base}/sites/${encodeURIComponent(site.slug)}`,
        lastModified: site.updatedAt ?? undefined,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ];
  } catch (error) {
    // 库不可用时至少下发静态页，别让 sitemap 直接 500
    console.error("[sitemap] 站点列表查询失败：", error);
    return staticEntries;
  }
}
