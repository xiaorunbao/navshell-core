import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CalendarClock, Eye, ThumbsUp } from "lucide-react";
import { getArticleBySlug, getFeaturedContent } from "@/lib/nav/repo";
import { RelativeTime } from "@/components/relative-time";

export const revalidate = 600;
export const dynamicParams = true;

export const metadata = { title: "社区资讯" };

/** 资讯详情：站内正文页，卡片点进来不再跳到原型站。数据来自 nav_article。 */
export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(decodeURIComponent(slug));
  if (!article) notFound();

  const { articles } = await getFeaturedContent();
  const related = articles.filter((item) => item.slug !== article.slug).slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-[900px] px-3 pb-10 pt-6 sm:px-5 lg:px-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        返回首页
      </Link>

      <article className="rounded-2xl border border-border/70 bg-card p-5 card-shadow sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="rounded-[3px] bg-brand-soft px-1.5 py-0.5 text-brand"># {article.sub}</span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="size-3" />
            <RelativeTime date={article.date} plain />
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Eye className="size-3" />
            {article.views}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <ThumbsUp className="size-3" />
            {article.likes}
          </span>
        </div>

        <h1 className="mt-3 text-[22px] font-semibold leading-snug text-foreground sm:text-[26px]">
          {article.title}
        </h1>

        <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded-xl bg-muted">
          <Image src={article.thumb} alt={article.title} fill sizes="(max-width:768px) 100vw, 860px" className="object-cover" />
        </div>

        <div className="mt-5 space-y-4 text-[14px] leading-[1.9] text-foreground/85">
          <p>{article.desc}</p>
          {article.body
            ? article.body.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
            : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {article.tags.map((tag) => (
            <Link
              key={tag}
              href={`/tags/${encodeURIComponent(tag)}`}
              className="rounded-full border border-border/70 px-2.5 py-1 text-[11px] text-muted-foreground transition hover:border-brand/40 hover:text-brand"
            >
              #{tag}
            </Link>
          ))}
        </div>

        {article.sourceUrl ? (
          <p className="mt-6 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
            原文收录自
            {article.sourceName ? ` ${article.sourceName}` : "外部站点"}，
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="ml-1 inline-flex items-center gap-0.5 text-brand hover:underline"
            >
              查看出处
              <ArrowUpRight className="size-3" />
            </a>
            （仅作来源标注，站内阅读不依赖外链）
          </p>
        ) : null}
      </article>

      {related.length ? (
        <section className="mt-6">
          <h2 className="mb-2.5 text-sm font-semibold text-foreground">继续阅读</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/articles/${item.slug}`}
                className="group rounded-xl border border-border/70 bg-card p-3 transition hover:shadow-[0_10px_24px_-16px_rgba(20,20,30,0.35)]"
              >
                <div className="relative aspect-[16/9] overflow-hidden rounded-md bg-muted">
                  <Image src={item.thumb} alt={item.title} fill sizes="280px" className="object-cover transition group-hover:scale-105" />
                </div>
                <p className="mt-2 line-clamp-2 text-[12.5px] font-medium leading-snug text-foreground group-hover:text-brand">
                  {item.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
