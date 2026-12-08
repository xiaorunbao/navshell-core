"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { HeroSearch } from "@/components/hero-search";
import { HotSection } from "@/components/hot-section";
import { LatestListings } from "@/components/latest-listings";
import { BlockSection } from "@/components/block-section";
import { EmptyHint } from "@/components/empty-hint";
import { TimezoneBar } from "@/components/timezone-bar";
import { HomeRightRail } from "@/components/home-right-rail";
import { useNavData } from "@/lib/nav/context";
import { useNavStore } from "@/lib/store";

/** 搜索命中数走后端接口：首屏不再为了一个数字把全站站点塞进浏览器。 */
function QueryBar() {
  const query = useNavStore((state) => state.query);
  const clearFilters = useNavStore((state) => state.clearFilters);
  const [matched, setMatched] = useState<number | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setMatched(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/nav/search?q=${encodeURIComponent(q)}&size=1`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((data: { total?: number }) => setMatched(Number(data.total) || 0))
        .catch(() => setMatched(null));
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  if (!query.trim()) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2.5 text-xs">
      <Search className="size-3.5 text-brand" />
      <span className="text-muted-foreground">
        搜索 <b className="text-foreground">“{query}”</b>
      </span>
      {matched !== null && (
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] text-brand">
          {matched} 个结果
        </span>
      )}
      <button
        onClick={clearFilters}
        className="ml-auto flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-[11px] text-muted-foreground transition hover:text-foreground"
      >
        <X className="size-3" />
        清除筛选
      </button>
    </div>
  );
}

export function HomeView() {
  const { blocks, siteById } = useNavData();
  const query = useNavStore((state) => state.query);
  const hasAny = blocks.some((block) =>
    block.siteIds.some((id) => {
      const site = siteById[id];
      if (!site) return false;
      return query.trim()
        ? [site.name, site.desc, site.tags.join(" "), site.subs.join(" ")]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        : true;
    })
  );

  return (
    <div>
      <HeroSearch />
      <HotSection />
      <TimezoneBar />
      <QueryBar />

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 min-[1200px]:grid-cols-[minmax(0,1fr)_318px]">
        {/* 主列 */}
        <div className="min-w-0">
          <LatestListings />

          <div id="blocks" className="mt-4 scroll-mt-28">
            {hasAny ? (
              blocks.map((block) => <BlockSection key={block.id} block={block} />)
            ) : (
              <EmptyHint text={`没有找到与“${query}”相关的站点，试试“配色”“素材”或“AI”`} />
            )}
          </div>
        </div>

        {/* 右侧情报栏：推广 / 收录统计 / 汇率 / 热点榜 / 网址榜 */}
        <HomeRightRail />
      </div>
    </div>
  );
}
