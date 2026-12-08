"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import type { NavSite } from "@/data/nav";
import { sitePath } from "@/lib/site";
import { cn } from "@/lib/utils";

/** 榜单指标对到接口参数：埋点未上线时按库内真实列排序，不做伪造热度。 */
const RANK_TABS = [
  { key: "week", label: "周榜", metric: "views" },
  { key: "day", label: "日榜", metric: "likes" },
  { key: "month", label: "月榜", metric: "hot" },
] as const;

/** 网址榜卡：粉色渐变头部 + 周/日/月榜切换 + 站点列表 + 查看完整榜单。 */
export function SidebarRankCard({
  siteId,
  className,
}: {
  /** 当前站点 id，用于把自身从榜单里剔除。 */
  siteId?: string;
  className?: string;
}) {
  const [tab, setTab] = useState<(typeof RANK_TABS)[number]["key"]>("week");
  const [list, setList] = useState<NavSite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const metric = RANK_TABS.find((item) => item.key === tab)?.metric ?? "views";

  // 侧栏只拉 6 条：不再为了 5 个名字把全站站点数组挂到客户端
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ metric, limit: "6" });
    fetch(`/api/nav/rankings?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items?: NavSite[] }) => {
        if (!active) return;
        setList((data.items ?? []).filter((item) => item.id !== siteId).slice(0, 5));
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setList([]);
        setError("榜单加载失败");
      });
    return () => {
      active = false;
    };
  }, [metric, siteId]);

  return (
    <section
      className={cn(
        "overflow-hidden rounded-[10px] bg-card shadow-[0_1px_3px_rgba(20,20,30,0.05)]",
        className
      )}
    >
      <div className="bg-[linear-gradient(180deg,#fce7e7_0%,#fdf1f0_100%)] px-4 pb-2.5 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-[14px] font-medium text-foreground">
            <Trophy className="size-3.5 text-[#e8555f]" />
            网址
          </h3>

          <div className="flex items-center gap-3 text-[12px]">
            {RANK_TABS.map((item) => (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={cn(
                  "relative pb-2 transition",
                  tab === item.key
                    ? "font-medium text-[#e8453c]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
                {tab === item.key && (
                  <span className="absolute inset-x-0 -bottom-[1px] mx-auto h-[2px] w-4 rounded-full bg-[#e8453c]" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2 px-3 pb-3">
        {list.length === 0 && (
          <p className="px-1 py-3 text-center text-[11px] text-muted-foreground">
            {error ?? "榜单加载中…"}
          </p>
        )}
        {list.map((item) => (
          <Link
            key={item.id}
            href={sitePath(item.slug)}
            className="group flex min-w-0 items-center gap-2.5 rounded-[8px] bg-[#f5f3f3] px-2.5 py-2 transition hover:bg-[#efecec] dark:bg-muted/40 dark:hover:bg-muted/60"
          >
            <SiteIcon site={item} size={32} className="rounded-[6px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium text-foreground group-hover:text-brand">
                {item.name}
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                {item.desc}
              </span>
            </span>
          </Link>
        ))}

        <Link
          href="/rankings?type=sites&range=today"
          className="mt-1 flex h-9 items-center justify-center rounded-[6px] bg-[#fbe0e0] text-[12px] text-[#e8453c] transition hover:bg-[#f8d2d2] dark:bg-brand-soft dark:text-brand"
        >
          查看完整榜单
        </Link>
      </div>
    </section>
  );
}
