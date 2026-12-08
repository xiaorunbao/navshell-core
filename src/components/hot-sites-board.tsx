"use client";

import { useState } from "react";
import { Flame } from "lucide-react";
import { PanelSiteTile } from "@/components/panel-site-tile";
import { HOT_SORT_MODES, sortHotSites, type HotSortMode } from "@/lib/nav/secondary-sort";
import { useNavData } from "@/lib/nav/context";
import { useNavStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** 首屏一批 8 个，点「加载更多」再加 8 个，避免首屏把 24 个热门卡全铺开。 */
const PAGE_SIZE = 8;

/**
 * 「热门网址」区：对齐原型次级页的模块 1——标题 + 发布/更新/浏览/点赞 筛选 + 站点卡网格 + 加载更多。
 * 排序模式只影响视图顺序，不改共享数据（sortHotSites 内部已复制）。
 */
export function HotSitesBoard() {
  const { hotSiteIds, siteById } = useNavData();
  const compact = useNavStore((state) => state.compact);
  const [mode, setMode] = useState<HotSortMode>("views");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const sites = sortHotSites(
    hotSiteIds.map((id) => siteById[id]).filter(Boolean),
    mode
  );
  const shown = sites.slice(0, visible);

  return (
    <section className="px-4 pb-4 pt-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg gradient-brand-soft text-brand ring-1 ring-brand/10">
          <Flame className="size-3.5" />
        </span>
        <h2 className="text-[14px] font-semibold text-foreground">热门网址</h2>
        <span className="text-[10px] text-muted-foreground">{sites.length} 个入口</span>

        {/* 筛选项与原型一致：发布 / 更新 / 浏览 / 点赞 */}
        <div className="ml-auto flex items-center gap-1 overflow-x-auto no-scrollbar">
          {HOT_SORT_MODES.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setMode(item.id);
                setVisible(PAGE_SIZE);
              }}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-[11px] transition",
                mode === item.id
                  ? "bg-brand-soft font-medium text-brand"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {shown.map((site) => (
          <PanelSiteTile key={site.id} site={site} compact={compact} />
        ))}
      </div>

      <div className="mt-3 text-center">
        {visible < sites.length ? (
          <button
            onClick={() => setVisible((current) => current + PAGE_SIZE)}
            className="rounded-full border border-border px-4 py-1.5 text-[11px] text-muted-foreground transition hover:border-brand/40 hover:text-brand"
          >
            加载更多
          </button>
        ) : (
          <span className="text-[11px] text-muted-foreground/70">已展示全部 {sites.length} 个入口</span>
        )}
      </div>
    </section>
  );
}
