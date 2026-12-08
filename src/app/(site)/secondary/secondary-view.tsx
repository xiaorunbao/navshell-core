"use client";

import { LayoutGrid, SlidersHorizontal } from "lucide-react";
import { SecondaryHero } from "@/components/secondary-hero";
import { FeaturedRow } from "@/components/featured-row";
import { HotSitesBoard } from "@/components/hot-sites-board";
import { PanelCard } from "@/components/panel-card";
import { EmptyHint } from "@/components/empty-hint";
import { Switch } from "@/components/ui/switch";
import { useNavData } from "@/lib/nav/context";
import { useNavStore } from "@/lib/store";

/**
 * 次级导航页：对齐原型结构——顶部筛选区（热门网址）+ 一个统一的白卡承载若干「分类 + more+ + 站点网格」。
 * 搜索态只筛分类面板，热门区暂时收起，避免两处结果各说各话。
 */
export function SecondaryView() {
  const { panels, siteById } = useNavData();
  const query = useNavStore((state) => state.query);
  const compact = useNavStore((state) => state.compact);
  const setCompact = useNavStore((state) => state.setCompact);

  const q = query.trim().toLowerCase();
  const total = panels.reduce((sum, panel) => sum + (panel.siteCount ?? panel.siteIds.length), 0);
  const visiblePanels = panels.filter(
    (panel) =>
      !q ||
      panel.siteIds.some((id) => {
        const site = siteById[id];
        if (!site) return false;
        return [site.name, site.desc, site.tags.join(" "), site.subs.join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
  );

  return (
    <div>
      <SecondaryHero />

      {!q && <FeaturedRow />}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-xl bg-muted text-foreground">
          <LayoutGrid className="size-4" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold leading-tight text-foreground">分类速览</h2>
          <p className="text-[11px] text-muted-foreground">
            {panels.length} 个场景 · {total} 个入口
          </p>
        </div>

        <div className="ml-auto flex items-center gap-3 rounded-full border border-border/60 bg-card px-3 py-1.5">
          <SlidersHorizontal className="size-3.5 text-muted-foreground" />
          <label
            htmlFor="compact-mode"
            className="cursor-pointer text-[11px] text-muted-foreground"
          >
            紧凑模式
          </label>
          <Switch
            id="compact-mode"
            checked={compact}
            onCheckedChange={setCompact}
            className="data-[state=checked]:bg-[#f1404b]"
          />
        </div>
      </div>

      {visiblePanels.length === 0 ? (
        <div className="mt-3">
          <EmptyHint text={`没有找到与“${query}”相关的入口`} />
        </div>
      ) : (
        <div className="mt-3 overflow-hidden rounded-2xl border border-border/70 bg-card card-shadow">
          {!q && (
            <>
              <HotSitesBoard />
              <div className="h-px bg-border/50" />
            </>
          )}
          <div className="divide-y divide-border/50">
            {visiblePanels.map((panel, index) => (
              <PanelCard key={panel.id} panel={panel} index={index} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
