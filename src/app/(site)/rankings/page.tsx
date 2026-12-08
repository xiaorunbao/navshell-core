"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import { EmptyHint } from "@/components/empty-hint";
import { PromoCard, StatsCard } from "@/components/home-right-rail";
import type { NavSite } from "@/data/nav";
import { useNavData } from "@/lib/nav/context";
import { parseCount, sitePath } from "@/lib/site";
import { heatCopy } from "@/lib/nav/view";
import { cn } from "@/lib/utils";

type RankType = "sites" | "software";
type RankPeriod = "day" | "week" | "month" | "total";

const TYPE_TABS: { id: RankType; label: string; short: string }[] = [
  // 只有真实存在且已挂站的分类才过滤；articles / books 入口已下线
  { id: "software", label: "软件排行榜", short: "软件" },
  { id: "sites", label: "网址排行榜", short: "网址" },
];

const PERIOD_TABS: { id: RankPeriod; label: string; desc: string }[] = [
  { id: "day", label: "日榜", desc: "近 7 日点击 + 收藏×3 综合排序" },
  { id: "week", label: "周榜", desc: "近 7 日点击热度排序" },
  { id: "month", label: "月榜", desc: "近 30 日点击与收藏综合排序" },
  { id: "total", label: "总榜", desc: "全站点击与收藏综合排序" },
];

function weight(site: NavSite, period: RankPeriod): number {
  const views = parseCount(site.views);
  const likes = parseCount(site.likes);
  switch (period) {
    case "week":
      return views;
    case "month":
      return likes;
    case "total":
      return views + likes * 10;
    case "day":
    default:
      return views;
  }
}

export default function RankingsPage() {
  const { heatMode } = useNavData();
  const [type, setType] = useState<RankType>("sites");
  const [pool, setPool] = useState<NavSite[]>([]);
  const [poolLoading, setPoolLoading] = useState(true);

  // 榜单池按 tab 现拉（最多 48 条），首屏不再为了四种榜单下发全站站点
  useEffect(() => {
    const url = "/api/nav/rankings?metric=views&limit=48";
    let active = true;
    setPoolLoading(true);
    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items?: NavSite[] }) => {
        if (!active) return;
        setPool(data.items ?? []);
      })
      .catch(() => {
        if (active) setPool([]);
      })
      .finally(() => {
        if (active) setPoolLoading(false);
      });
    return () => {
      active = false;
    };
  }, [type]);
  const [period, setPeriod] = useState<RankPeriod>("day");
  const [rankMap, setRankMap] = useState<Record<string, number>>({});
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const reqRef = useRef(0);

  useEffect(() => {
    let active = true;
    const reqId = ++reqRef.current;
    fetch(`/api/analytics/rankings?period=${period}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("bad"))))
      .then((data: { rankings?: { siteId: string; count: number }[] }) => {
        if (!active || reqId !== reqRef.current) return;
        const map: Record<string, number> = {};
        for (const item of data.rankings ?? []) {
          map[item.siteId] = item.count;
        }
        setRankMap(map);
        setLiveLoaded(true);
        setLoading(false);
      })
      .catch(() => {
        if (!active || reqId !== reqRef.current) return;
        setRankMap({});
        setLiveLoaded(false);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period]);

  const list = useMemo(() => {
    const hasLive = heatMode === "live" && liveLoaded && !loading && Object.keys(rankMap).length > 0;
    // 没有埋点数据时不做热度排序，保持快照里的推荐序（isHot 优先、sort 升序）
    if (!hasLive) return pool;
    return [...pool].sort((a, b) => {
      const countA = rankMap[a.id] ?? 0;
      const countB = rankMap[b.id] ?? 0;
      if (countB !== countA) return countB - countA;
      return weight(b, period) - weight(a, period);
    });
  }, [period, rankMap, liveLoaded, loading, pool, heatMode]);

  const activeType = TYPE_TABS.find((item) => item.id === type);
  const activePeriod = PERIOD_TABS.find((item) => item.id === period);
  const copy = heatCopy(heatMode, activePeriod?.label ?? "");
  /** 右栏双列热门网址：跟随当前榜单取前 12 条。 */
  const hotSites = list.slice(0, 12);

  return (
    <div>
      {/* 红色渐变通栏 Hero */}
      <section className="relative -mx-3 overflow-hidden bg-[linear-gradient(135deg,#f1404b_0%,#d92d3a_52%,#ff7a45_100%)] px-3 py-10 text-white sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6 sm:py-12">
        <div className="pointer-events-none absolute inset-0 dot-grid opacity-30" />
        <Trophy
          className="pointer-events-none absolute -right-10 -top-10 size-56 text-white/10"
          strokeWidth={1}
        />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setType(tab.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs transition sm:text-[13px]",
                  type === tab.id
                    ? "bg-white font-semibold text-foreground shadow-sm"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <h1 className="mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">
            {heatMode === "live" ? `${activeType?.short}${copy.title}` : "网址推荐榜"}
          </h1>
          <p className="mt-2 text-xs text-white/75 sm:text-sm">{copy.hint}</p>
        </div>
      </section>

      {/* 榜单列表 + 右栏情报卡 */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_318px]">
      <section className="rounded-2xl border border-border/70 bg-card p-4 card-shadow sm:p-5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {heatMode === "live" ? (
            PERIOD_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setPeriod(tab.id);
                  setLoading(true);
                }}
                title={tab.desc}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs transition",
                  period === tab.id
                    ? "gradient-brand text-white shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))
          ) : (
            <span className="rounded-full bg-muted px-3 py-1.5 text-[11px] text-muted-foreground">
              推荐序 · 暂无埋点数据
            </span>
          )}
        </div>

        {list.length === 0 ? (
          <div className="mt-4">
            <EmptyHint text={poolLoading ? "榜单加载中…" : "该分类下暂无上榜站点"} />
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {list.map((site) => (
              <Link
                key={site.id}
                href={sitePath(site.slug)}
                className="group flex items-center gap-3 rounded-xl bg-muted/40 px-3 py-3 transition hover:bg-muted/70"
              >
                <SiteIcon site={site} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground group-hover:text-brand">
                    {site.name}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {site.desc}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 右栏：推广卡 + 收录统计 + 双列热门网址 */}
      <aside className="hidden min-w-0 space-y-4 lg:block">
        <PromoCard />
        <StatsCard />
        <RankHotSites list={hotSites} />
      </aside>
      </div>
    </div>
  );
}

/** 右栏双列热门网址：取当前榜单前 12 条，两列并排。 */
function RankHotSites({ list }: { list: NavSite[] }) {
  return (
    <section className="rounded-[10px] bg-card p-3 shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
      <div className="flex items-center gap-1.5">
        <Trophy className="size-3.5 text-[#e8555f]" />
        <h3 className="text-[13px] font-medium text-foreground">热门网址</h3>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {list.map((site) => (
          <Link
            key={site.id}
            href={sitePath(site.slug)}
            className="group flex min-w-0 items-center gap-1.5 rounded-[6px] bg-muted/40 px-2 py-1.5 transition hover:bg-muted/70"
          >
            <SiteIcon site={site} size={18} />
            <span className="min-w-0 flex-1 truncate text-[11.5px] text-foreground group-hover:text-brand">
              {site.name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}



