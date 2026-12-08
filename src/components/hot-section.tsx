"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Flame } from "lucide-react";
import { SiteCard } from "@/components/site-card";
import { EmptyHint } from "@/components/empty-hint";
import type { NavSite } from "@/data/nav";
import { rankSites, type RankMetric } from "@/lib/site";
import { useNavStore } from "@/lib/store";
import { useNavData } from "@/lib/nav/context";
import { cn } from "@/lib/utils";

/** 与原型一致：6 个排序维度全部保留；无埋点时仍可排序，只是按库内计数（0 值稳定排序）。 */
const METRICS: { id: RankMetric; label: string }[] = [
  { id: "published", label: "发布" },
  { id: "updated", label: "更新" },
  { id: "views", label: "浏览" },
  { id: "likes", label: "点赞" },
  { id: "favorites", label: "收藏" },
  { id: "comments", label: "评论" },
];

const METRIC_DESC: Record<RankMetric, string> = {
  published: "按收录时间最新排序",
  updated: "按最近更新时间排序",
  views: "按近 7 日点击排序",
  likes: "按点赞数排序",
  favorites: "按收藏数排序",
  comments: "按评论数排序",
};

/** 首屏 12 条（3 行 4 列），「加载更多」一次补满热门池。 */
const FIRST_SCREEN = 12;

export function HotSection() {
  const { hotSiteIds, siteById, heatMode } = useNavData();
  const query = useNavStore((state) => state.query);
  const [metric, setMetric] = useState<RankMetric>("views");
  const [shown, setShown] = useState(FIRST_SCREEN);

  // 依赖要跟着数据走：旧实现写成 []，数据变了排序池不会重建
  const pool = useMemo(
    () => hotSiteIds.map((id) => siteById[id]).filter(Boolean) as NavSite[],
    [hotSiteIds, siteById]
  );

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = pool.filter((site) =>
      q ? [site.name, site.desc, site.tags.join(" ")].join(" ").toLowerCase().includes(q) : true
    );
    return rankSites(metric, filtered);
  }, [pool, metric, query]);

  const visible = items.slice(0, shown);

  return (
    <section id="hot" className="mt-5 scroll-mt-28">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-xl gradient-brand text-white shadow-[0_10px_20px_-10px_rgba(241,64,75,0.65)] ring-1 ring-white/20">
          <Flame className="size-4" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold leading-tight text-foreground">热门网址</h2>
          <p className="text-[11px] text-muted-foreground">
            {heatMode === "live" ? METRIC_DESC[metric] : `${METRIC_DESC[metric]}（暂无埋点，按库内计数）`}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
          TOP {Math.min(items.length, shown)}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <div className="flex flex-wrap items-center gap-0.5 rounded-full bg-muted p-1">
            {METRICS.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setMetric(item.id);
                  setShown(FIRST_SCREEN);
                }}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] transition",
                  metric === item.id
                    ? "gradient-brand text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyHint text="没有匹配的热门站点" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visible.map((site, index) => (
              <SiteCard key={site.id} site={site} rank={index + 1} />
            ))}
          </div>
          {items.length > shown && (
            <button
              onClick={() => setShown(items.length)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-card/50 py-2.5 text-xs text-muted-foreground transition hover:border-brand/40 hover:text-brand"
            >
              加载更多
              <ChevronDown className="size-3.5" />
            </button>
          )}
        </>
      )}
    </section>
  );
}
