import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteCard } from "@/components/site-card";
import { EmptyHint } from "@/components/empty-hint";
import { getBlockPage } from "@/lib/nav/repo";
import { getSettings, siteBaseUrl } from "@/lib/settings";
import { sitePath } from "@/lib/site";

/** 分类聚合页：首页每个区块的「更多」都落到这里，长尾不再挤在首页。 */
const PAGE_SIZE = 24;

type PageProps = {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ page?: string; sub?: string }>;
};

export const revalidate = 60;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const [data, settings] = await Promise.all([
    getBlockPage(key, { page: 0, size: 1 }),
    getSettings(),
  ]);
  if (!data.block) return { title: "分类不存在" };
  return {
    title: `${data.block.title} · 全部站点｜${settings.brandName}`,
    // 分类页原来复用首页描述，和页面对不上；这里按真实收录量写
    description: `${data.block.title}共收录 ${data.total} 个站点，按热度与更新时间排序，提供官网入口与同类推荐。`,
    // 分页参数不进 canonical，避免 page=1..n 被当成独立页面
    alternates: { canonical: `/blocks/${encodeURIComponent(key)}` },
  };
}

export default async function BlockPage({ params, searchParams }: PageProps) {
  const { key } = await params;
  const { page: pageRaw, sub = "" } = await searchParams;
  const page = Math.max(0, Number.parseInt(pageRaw ?? "0", 10) || 0);

  const data = await getBlockPage(key, { page, size: PAGE_SIZE, sub: sub || undefined });
  if (!data.block) notFound();

  const settings = await getSettings();
  const base = siteBaseUrl(settings);
  // 分类页补 ItemList：告诉搜索引擎这是一个有序的站点清单，而不只是一堆卡片
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${data.block.title} · 全部站点`,
    numberOfItems: data.total,
    itemListElement: data.items.map((site, index) => ({
      "@type": "ListItem",
      position: page * PAGE_SIZE + index + 1,
      url: `${base}${sitePath(site.slug)}`,
      name: site.name,
    })),
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const prevHref = `/blocks/${key}?page=${page - 1}${sub ? `&sub=${encodeURIComponent(sub)}` : ""}`;
  const nextHref = `/blocks/${key}?page=${page + 1}${sub ? `&sub=${encodeURIComponent(sub)}` : ""}`;

  return (
    <div className="mx-auto w-full max-w-[1480px] px-3 pb-10 pt-24 sm:px-5 lg:px-6">
      {data.items.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
        />
      )}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="flex items-center gap-1 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回首页
        </Link>
        <div>
          <h1 className="text-lg font-semibold text-foreground">{data.block.title}</h1>
          <p className="text-xs text-muted-foreground">
            共 {data.total} 个站点{sub ? ` · ${sub}` : ""} · 第 {page + 1}/{totalPages} 页
          </p>
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyHint text="该分类下暂时没有站点" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {data.items.map((site) => (
            <SiteCard key={site.id} site={site} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3">
          {page > 0 ? (
            <Link
              href={prevHref}
              className="flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition hover:text-foreground"
            >
              <ChevronLeft className="size-3.5" />
              上一页
            </Link>
          ) : (
            <span className="flex items-center gap-1 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground/50">
              <ChevronLeft className="size-3.5" />
              上一页
            </span>
          )}
          <span className="text-xs tabular-nums text-muted-foreground">
            {page + 1} / {totalPages}
          </span>
          {page + 1 < totalPages ? (
            <Link
              href={nextHref}
              className="flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition hover:text-foreground"
            >
              下一页
              <ChevronRight className="size-3.5" />
            </Link>
          ) : (
            <span className="flex items-center gap-1 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground/50">
              下一页
              <ChevronRight className="size-3.5" />
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
