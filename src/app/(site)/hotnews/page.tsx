import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Flame, RefreshCw, TrendingUp } from "lucide-react";
import { getHotBoards } from "@/lib/hotnews";
import { getRankedSites } from "@/lib/nav/repo";

export const metadata = { title: "今日热点 · 百度热搜 + 站内榜单" };

/**
 * 今日热点：左侧百度热搜（实时抓取），右侧站内两道真榜（浏览 / 收藏）。
 * 旧版三栏「百度热点 / 人民网 / 澎湃」是手写示例，已删除——宁可少一栏，也不放假新闻。
 */
export default async function HotNewsPage() {
  const [boards, mostViewed, mostLiked] = await Promise.all([
    getHotBoards(),
    getRankedSites("views", 10),
    getRankedSites("favCount", 10),
  ]);
  const baidu = boards[0];
  const live = Boolean(baidu?.live && baidu.items.length);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-3 pb-10 pt-6 sm:px-5 lg:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="flex items-center gap-1 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回首页
        </Link>
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Flame className="size-4 text-brand" />
            今日热点
          </h1>
          <p className="text-xs text-muted-foreground">
            百度热搜实时抓取（5 分钟缓存） · 站内榜单按真实浏览 / 收藏排序
          </p>
        </div>
        <span
          className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] ${
            live ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground"
          }`}
        >
          <RefreshCw className="size-3" />
          {live ? "实时" : "接口不可达"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-border/70 bg-card p-4 card-shadow">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">百度热搜</h2>
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] text-brand">
              {baidu?.items.length ?? 0} 条
            </span>
          </div>

          {live ? (
            <ol className="space-y-0.5">
              {baidu.items.slice(0, 20).map((item, index) => (
                <li key={`${item.word}-${index}`}>
                  <Link
                    href={item.url ?? `/search?q=${encodeURIComponent(item.word)}`}
                    target={item.url ? "_blank" : undefined}
                    rel={item.url ? "noopener noreferrer" : undefined}
                    className="flex items-start gap-3 rounded-[6px] px-2 py-2 transition hover:bg-muted/50"
                  >
                    <span
                      className={`mt-0.5 w-5 shrink-0 text-center text-[11px] font-semibold tabular-nums ${
                        index < 3 ? "text-[#e8453c]" : "text-muted-foreground/70"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-foreground/85">
                      {item.word}
                    </span>
                    {item.hot ? (
                      <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/70">{item.hot}</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-16 text-center text-xs text-muted-foreground">
              实时接口暂不可用，稍后刷新页面重试
            </p>
          )}
        </section>

        <div className="space-y-4">
          <RankList title="站内浏览最多" icon={TrendingUp} items={mostViewed} metric="views" />
          <RankList title="站内收藏最多" icon={Flame} items={mostLiked} metric="likes" />
        </div>
      </div>
    </div>
  );
}

type RankItem = { slug: string; name: string; desc: string; views: string; likes: string };

/** 站内榜单纯服务端渲染，点条目进站点详情页（不直接外跳）。 */
function RankList({
  title,
  icon: Icon,
  items,
  metric,
}: {
  title: string;
  icon: typeof Flame;
  items: RankItem[];
  metric: "views" | "likes";
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card p-4 card-shadow">
      <div className="mb-2 flex items-center gap-1.5">
        <Icon className="size-3.5 text-brand" />
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <Link href="/rankings" className="ml-auto inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-brand">
          全部
          <ArrowUpRight className="size-3" />
        </Link>
      </div>
      <ol className="space-y-0.5">
        {items.slice(0, 8).map((item, index) => (
          <li key={item.slug}>
            <Link
              href={`/sites/${item.slug}`}
              className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 transition hover:bg-muted/50"
            >
              <span className="w-4 shrink-0 text-center text-[11px] tabular-nums text-muted-foreground/70">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground/85">{item.name}</span>
              <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/70">
                {item[metric] === "0" ? "—" : item[metric]}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
