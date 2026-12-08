"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { NavIcon } from "@/components/nav-icons";
import { SiteCard } from "@/components/site-card";
import { ArticleCard } from "@/components/article-card";
import { BookCard } from "@/components/book-card";
import { EmptyHint } from "@/components/empty-hint";
import { useShell, useSiteById } from "@/lib/nav/context";
import type { NavBlock, NavSite } from "@/data/nav";
import { ARTICLE_SUBS, BOOK_SUBS } from "@/data/featured";
import { useNavStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  recommend: "from-[#ff7a45] via-[#f1404b] to-[#d92d3a]",
  cloud: "from-[#38bdf8] via-[#4f7df3] to-[#7a0fd0]",
  community: "from-[#c218e6] via-[#8618db] to-[#5b0fc4]",
  books: "from-[#f2a33a] via-[#f4772e] to-[#e0323d]",
  apps: "from-[#34d399] via-[#14b8a6] to-[#0e7490]",
  demo: "from-[#22d3ee] via-[#2f80ed] to-[#4f46e5]",
  tools: "from-[#a855f7] via-[#8618db] to-[#5b0fc4]",
  assets: "from-[#fb7185] via-[#f1404b] to-[#c218e6]",
  ued: "from-[#60a5fa] via-[#2f80ed] to-[#4338ca]",
};

/** 文章 / 书籍卡更高，首屏 6 条；站点块首屏 12 条（壳里已截好，见 SHELL_BLOCK_SITES）。 */
const ARTICLE_LIMIT = 6;
/** 书封区一行 8 本更接近原型，别和资讯卡共用 6 条上限 */
const BOOK_LIMIT = 8;
/** 服务端过滤（子分类 / 搜索）时一次取的条数，后端上限 48。 */
const PAGE_SIZE = 48;

type BlockPayload = { items: NavSite[]; total: number };

export function BlockSection({ block }: { block: NavBlock }) {
  const siteById = useSiteById();
  const query = useNavStore((state) => state.query);
  const activeCategory = useNavStore((state) => state.activeCategory);
  const activeSub = useNavStore((state) => state.activeSub);
  const selectCategory = useNavStore((state) => state.selectCategory);

  const [remote, setRemote] = useState<NavSite[] | null>(null);
  const [remoteTotal, setRemoteTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sub = activeCategory === block.id ? activeSub : null;
  const q = query.trim().toLowerCase();

  /** 卡片形态由库里的 layout 决定（article 资讯 / book 书封 / site 站点）。 */
  const isArticle = block.layout === "article" || block.id === "community";
  const isBook = block.layout === "book" || block.id === "books";

  // 资讯 / 书籍改用壳下发的库数据（不再 import 静态数组）；站点块在子分类或搜索时改走后端，避免只过滤首屏 12 条
  const { articles, books } = useShell();
  const serverFiltered = !isArticle && !isBook && Boolean(sub || q);

  const featuredArticles = useMemo(() => {
    if (!isArticle) return [];
    return articles.filter((item) => {
      const matchSub = sub ? item.sub === sub || item.tags.includes(sub) : true;
      const matchQuery = q
        ? [item.title, item.desc, item.sub, item.tags.join(" ")].join(" ").toLowerCase().includes(q)
        : true;
      return matchSub && matchQuery;
    });
  }, [isArticle, sub, q, articles]);

  const featuredBooks = useMemo(() => {
    if (!isBook) return [];
    return books.filter((item) => {
      const matchSub = sub ? item.sub === sub || item.tags.includes(sub) : true;
      const matchQuery = q
        ? [item.title, item.desc, item.sub, item.tags.join(" ")].join(" ").toLowerCase().includes(q)
        : true;
      return matchSub && matchQuery;
    });
  }, [isBook, sub, q, books]);

  /** 首屏站点：壳里已经给每个区块带好 12 条 id。 */
  const seeded = block.siteIds.map((id) => siteById[id]).filter(Boolean);

  const loadPage = useMemo(() => {
    return async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          key: block.id,
          page: "0",
          size: String(PAGE_SIZE),
        });
        if (sub) params.set("sub", sub);
        if (q) params.set("q", q);
        const res = await fetch(`/api/nav/blocks?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as BlockPayload;
        setRemoteTotal(Number(data.total) || 0);
        setRemote(data.items ?? []);
      } catch {
        // 失败不静默：保留首屏卡片，给出重试入口
        setError("加载失败，请稍后重试");
      } finally {
        setLoading(false);
      }
    };
  }, [block.id, sub, q]);

  useEffect(() => {
    if (!serverFiltered) {
      setRemote(null);
      setRemoteTotal(null);
      return;
    }
    void loadPage();
  }, [serverFiltered, loadPage]);

  const visibleSites = serverFiltered ? remote ?? [] : seeded;
  /** 总数以库里的真实计数为准：旧实现用首屏 seed 长度，导致「8 个站点」与侧栏 12 对不上。 */
  const total = isArticle
    ? featuredArticles.length
    : isBook
      ? featuredBooks.length
      : serverFiltered
        ? remoteTotal ?? block.siteCount
        : block.siteCount;
  const tabs = isArticle ? ARTICLE_SUBS : isBook ? BOOK_SUBS : block.subs.map((item) => item.label);
  const visibleArticles = featuredArticles.slice(0, ARTICLE_LIMIT);
  const visibleBooks = featuredBooks.slice(0, BOOK_LIMIT);
  const tone = TONES[block.id] ?? "from-rose-500 to-orange-400";

  if (q && total === 0 && !loading) return null;

  const moreHref = `/blocks/${block.id}${sub ? `?sub=${encodeURIComponent(sub)}` : ""}`;

  return (
    <section
      id={`block-${block.id}`}
      className="scroll-mt-28 pt-6 first:pt-0"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "flex size-8 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-[0_8px_18px_-10px_rgba(80,30,140,0.55)] ring-1 ring-white/20",
            tone
          )}
        >
          <NavIcon name={block.icon} className="size-4" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold leading-tight text-foreground">
            {block.title}
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {total} {isArticle ? "篇资讯" : isBook ? "本推荐" : "个站点"}
            {sub ? ` · ${sub}` : ""}
          </p>
        </div>

        {tabs.length > 0 && (
          <div className="ml-1 flex flex-wrap items-center gap-1">
            <button
              onClick={() => selectCategory(block.id, null)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] transition",
                !sub
                  ? "gradient-brand-soft border border-brand/15 font-semibold text-brand"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              全部
            </button>
            {tabs.map((item) => (
              <button
                key={item}
                onClick={() => selectCategory(block.id, item)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] transition",
                  sub === item
                    ? "gradient-brand-soft border border-brand/15 font-semibold text-brand"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item}
              </button>
            ))}
          </div>
        )}

        {/* more+ 与原型一致：跳分类聚合页，不再就地展开 */}
        {!isArticle && !isBook && (
          <Link
            href={moreHref}
            className="ml-auto flex items-center gap-0.5 text-xs text-muted-foreground transition hover:text-brand"
          >
            更多
            <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>

      {total === 0 ? (
        loading ? (
          <div className="h-24 animate-pulse rounded-xl border border-dashed border-border bg-card/60" />
        ) : (
          <EmptyHint text={isArticle ? "该分类下没有匹配的资讯" : isBook ? "该分类下没有匹配的书籍" : "该分类下没有匹配的站点"} />
        )
      ) : (
        <>
          {isArticle ? (
            <div className="grid grid-cols-1 gap-3 min-[1200px]:grid-cols-2">
              {visibleArticles.map((article) => (
                <ArticleCard key={`${block.id}-${article.id}`} article={article} />
              ))}
            </div>
          ) : isBook ? (
            <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
              {visibleBooks.map((book) => (
                <BookCard key={`${block.id}-${book.id}`} book={book} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {visibleSites.map((site) => (
                <SiteCard key={`${block.id}-${site.id}`} site={site} />
              ))}
            </div>
          )}

          {loading && (
            <p className="mt-3 text-center text-xs text-muted-foreground">加载中…</p>
          )}

          {error && (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-dashed border-destructive/40 bg-destructive/5 py-2.5 text-xs text-destructive">
              {error}
              <button onClick={() => void loadPage()} className="underline underline-offset-2">
                重试
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
