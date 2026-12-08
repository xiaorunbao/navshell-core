import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Tag } from "lucide-react";
import { SiteCard } from "@/components/site-card";
import { EmptyHint } from "@/components/empty-hint";
import { getSitesByTag } from "@/lib/nav/repo";
import { getSettings } from "@/lib/settings";

/** 标签页随数据变更按需渲染，10 分钟再验证一次。 */
export const revalidate = 600;

function resolveTag(slug: string) {
  return decodeURIComponent(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const { tag } = await params;
  const [name, settings] = [resolveTag(tag), await getSettings()];
  return {
    title: `# ${name} · ${settings.brandName}`,
    // 标签页是长尾入口：描述说明「这里有什么」，比只重复标签名更容易被搜索与 AI 摘要采用
    description: `「${name}」主题下的优质站点合集，含官网入口、站点简介与同类推荐，持续更新｜${settings.brandName}`,
    alternates: { canonical: `/tags/${encodeURIComponent(name)}` },
  };
}

export default async function TagPage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag } = await params;
  const name = resolveTag(tag);
  const matched = await getSitesByTag(name);

  if (matched.length === 0) notFound();

  return (
    <div>
      <Link
        href="/iotags"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-brand"
      >
        <ArrowLeft className="size-3.5" />
        返回标签云
      </Link>

      <section className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-card p-5 card-shadow sm:p-6">
        <span className="flex size-10 items-center justify-center rounded-xl gradient-brand-soft text-brand ring-1 ring-brand/10">
          <Tag className="size-4.5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            # {name}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            共收录 {matched.length} 个相关站点
          </p>
        </div>
      </section>

      {matched.length === 0 ? (
        <div className="mt-4">
          <EmptyHint text="该标签下暂无站点" />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {matched.map((site, index) => (
            <SiteCard key={site.id} site={site} rank={index < 3 ? index + 1 : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
