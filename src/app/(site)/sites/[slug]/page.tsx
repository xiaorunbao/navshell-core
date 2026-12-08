import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { SiteDetailView } from "@/components/site-detail-view";
import { NavSitesProvider } from "@/lib/nav/context";
import { getSitePageData } from "@/lib/nav/repo";
import { getSettings, siteBaseUrl } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";
import { sitePath } from "@/lib/site";
import ogShotSlugs from "@/data/og-images.json";

/** 预生成过专属分享图的 slug 集合：脚本一次构建，其余站点统一回落到品牌图 */
const OG_SHOT_SLUGS = new Set<string>(ogShotSlugs as string[]);

/**
 * 详情页按需渲染 + 跨请求缓存：
 * - 不再 generateStaticParams 全量预渲染（976 条 × 构建时间不可接受）
 * - 查询用 unstable_cache 包住，revalidate=600 才真正生效（连续访问同一页只打 1 次 SQL）
 */
export const revalidate = 600;
export const dynamicParams = true;

function resolveSlug(slug: string) {
  return decodeURIComponent(slug).replace(/\.html$/i, "");
}

/** 同一 slug 10 分钟内复用查询结果；后台改数据时按 tag 失效。 */
const loadSitePage = unstable_cache(
  async (slug: string) => getSitePageData(slug),
  ["nav-site-detail"],
  { revalidate: 600, tags: ["nav-site"] }
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [{ site }, settings] = await Promise.all([
    loadSitePage(resolveSlug(slug)),
    getSettings(),
  ]);

  if (!site) {
    return { title: withBrandName("站点未找到", settings) };
  }

  // 标题不再把站点名重复两遍：站点名 + 首个标签 + 品牌，控制在 30 字内
  const primaryTag = site.tags[0] ?? site.subs[0] ?? "导航站";
  const title = `${site.name} - ${primaryTag}｜${settings.brandName}`.slice(0, 30);
  const keywords = [...new Set([site.name, ...site.tags, ...site.subs])];
  // 收录描述普遍偏短（实测 9–10 字），补上标签与收录说明，凑到 60–80 字可读区间
  const descText = `${site.desc}｜${keywords.slice(0, 4).join("、")}。收录于 ${settings.brandName}，提供官网入口与同类站点推荐。`.slice(0, 80);
  const base = siteBaseUrl(settings);
  // 分享图：热门站点用预生成的 1200×630 专属卡，其余回落到品牌图，避免拿站点小图标充数
  const hasShot = OG_SHOT_SLUGS.has(site.slug);
  const ogImage = `${base}${hasShot ? `/og/${site.slug}.jpg` : "/og.png"}`;

  return {
    title,
    description: descText,
    keywords: keywords.join(", "),
    alternates: { canonical: sitePath(site.slug) },
    openGraph: {
      type: "article",
      title: `${site.name} - ${primaryTag}`,
      description: descText,
      url: `${base}${sitePath(site.slug)}`,
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${site.name} - ${primaryTag}`, type: hasShot ? "image/jpeg" : "image/png" }],
      siteName: settings.brandName,
    },
    twitter: {
      card: "summary_large_image",
      title: `${site.name} - ${primaryTag}`,
      description: descText,
      images: [ogImage],
    },
  };
}

export default async function SiteDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ site, blocks, related }, settings] = await Promise.all([
    loadSitePage(resolveSlug(slug)),
    getSettings(),
  ]);

  if (!site) notFound();

  // 只下发当前站点 + 12 条相关站点，详情页 payload 与全站规模解耦
  const merged = { sites: [site, ...related.sites] };
  const base = siteBaseUrl(settings);
  // 面包屑：首页 → 所属分类 → 当前站点，与页面可见导航一致
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首页", item: `${base}/` },
      ...(blocks[0]
        ? [{ "@type": "ListItem", position: 2, name: blocks[0].title, item: `${base}/blocks/${blocks[0].id}` }]
        : []),
      { "@type": "ListItem", position: blocks[0] ? 3 : 2, name: site.name, item: `${base}${sitePath(site.slug)}` },
    ],
  };

  return (
    <NavSitesProvider data={merged}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <SiteDetailView site={site} parentCategories={blocks} />
    </NavSitesProvider>
  );
}
