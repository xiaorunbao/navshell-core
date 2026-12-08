"use client";

import { useState } from "react";
import { NavIcon } from "@/components/nav-icons";
import { PanelSiteTile } from "@/components/panel-site-tile";
import { EmptyHint } from "@/components/empty-hint";
import type { NavPanel, NavSite } from "@/data/nav";
import { useNavStore } from "@/lib/store";
import { useNavData } from "@/lib/nav/context";
import { cn } from "@/lib/utils";

/** 首屏壳里每个面板只带 6 条，先铺满 8 格；点 more+ 再拉剩余站点。 */
const LIMIT = 8;

/**
 * 次级页分类面板：对齐原型 content-card 里的一段「分类标题 + more+ + 站点卡网格」。
 * 自身不再带边框和背景——整页共用一个外层白卡，段落之间用分隔线断开。
 * more+ 走 /api/nav/blocks?surface=secondary 拉长尾，不把全部站点塞进首屏。
 */
export function PanelCard({ panel }: { panel: NavPanel; index?: number }) {
  const { siteById } = useNavData();
  const query = useNavStore((state) => state.query);
  const compact = useNavStore((state) => state.compact);
  const expanded = useNavStore((state) => state.expanded[`panel-${panel.id}`] ?? false);
  const toggleExpanded = useNavStore((state) => state.toggleExpanded);
  const [tab, setTab] = useState<string | null>(null);
  const [extra, setExtra] = useState<NavSite[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const shellSites = panel.siteIds.map((id) => siteById[id]).filter(Boolean);
  // 长尾只在展开时参与渲染，未展开不占内存也不占首屏 token
  const all = expanded && extra ? mergeById(shellSites, extra) : shellSites;
  const totalCount = Math.max(panel.siteCount, all.length);

  const q = query.trim().toLowerCase();
  const filtered = all.filter((site) => {
    const matchTab = tab ? site.subs.includes(tab) : true;
    const matchQuery = q
      ? [site.name, site.desc, site.tags.join(" "), site.subs.join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(q)
      : true;
    return matchTab && matchQuery;
  });

  const visible = expanded ? filtered : filtered.slice(0, LIMIT);
  const hasMore = totalCount > LIMIT;

  /** more+ 首次点击先拉长尾，再展开；已展开则收起。 */
  const onMore = async () => {
    if (expanded) {
      toggleExpanded(`panel-${panel.id}`);
      return;
    }
    toggleExpanded(`panel-${panel.id}`);
    if (extra || loading) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/nav/blocks?key=${encodeURIComponent(panel.id)}&surface=secondary&page=0&size=48`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { items?: NavSite[] };
      setExtra(json.items ?? []);
      setLoadError(false);
    } catch {
      setExtra([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  if (q && filtered.length === 0) return null;

  return (
    <section id={`panel-${panel.id}`} className="scroll-mt-28 px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground">
          <NavIcon name={panel.icon} className="size-3.5" />
        </span>
        <h3 className="text-[13px] font-semibold leading-tight text-foreground">{panel.title}</h3>
        <span className="text-[10px] text-muted-foreground">{totalCount} 个入口</span>

        {/* 子分类筛选：保留原有能力，样式压到与原型标签同量级 */}
        {panel.tabs.length > 0 ? (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setTab(null)}
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] transition",
                tab === null ? "bg-brand-soft font-medium text-brand" : "text-muted-foreground hover:bg-muted"
              )}
            >
              全部
            </button>
            {panel.tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[10px] transition",
                  tab === item.id ? "bg-brand-soft font-medium text-brand" : "text-muted-foreground hover:bg-muted"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}

        {hasMore ? (
          <button
            onClick={() => void onMore()}
            className="ml-auto shrink-0 text-[11px] text-muted-foreground transition hover:text-brand"
          >
            {loading && !expanded ? "加载中…" : expanded ? "收起" : "more+"}
          </button>
        ) : null}
      </div>

      {filtered.length === 0 && !loading ? (
        <div className="mt-2">
          <EmptyHint text={loadError ? "长尾入口加载失败，稍后重试" : "没有匹配的入口"} />
        </div>
      ) : (
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {visible.map((site) => (
            <PanelSiteTile key={`${panel.id}-${site.id}`} site={site} compact={compact} />
          ))}
        </div>
      )}
    </section>
  );
}

/** 壳内首屏站点 + 长尾站点合并去重：接口可能把首屏那 6 条也返回来。 */
function mergeById(base: NavSite[], extra: NavSite[]): NavSite[] {
  const seen = new Set(base.map((site) => site.id));
  return [...base, ...extra.filter((site) => !seen.has(site.id))];
}
