"use client";

import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import { goHref, sitePath } from "@/lib/site";
import type { NavSite } from "@/data/nav";
import { useNavStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * 次级导航站点瓦片：对齐原型 sites-item 卡片（图标 + 标题 + 两行描述 + 右上直达），
 * 卡片网格里用，和首页 SiteCard 的横向长条形态区分开。
 */
export function PanelSiteTile({
  site,
  compact = false,
  className,
}: {
  site: NavSite;
  /** 紧凑模式：只留标题，省掉描述，一屏塞更多入口 */
  compact?: boolean;
  className?: string;
}) {
  const addRecent = useNavStore((state) => state.addRecent);
  const router = useRouter();

  const openDetail = () => {
    addRecent(site.id);
    router.push(sitePath(site.slug));
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openDetail}
      onKeyDown={(event) => {
        if (event.key === "Enter") openDetail();
      }}
      className={cn(
        "group relative flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-card p-3 transition",
        "hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_10px_24px_-16px_rgba(80,20,160,0.55)]",
        className
      )}
    >
      <SiteIcon site={site} size={compact ? 28 : 34} />

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 pr-5">
          <span className="truncate text-[13px] font-medium text-foreground">{site.name}</span>
          {site.tags.includes("常用推荐") && (
            <span className="shrink-0 rounded bg-brand-soft px-1 text-[9px] text-brand">推荐</span>
          )}
        </span>
        {!compact && (
          <span className="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
            {site.desc}
          </span>
        )}
      </span>

      {/* 直达按钮：原型卡片右上角的跳转箭头，hover 才点亮，平时不抢视觉 */}
      <a
        href={goHref(site.url)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => {
          event.stopPropagation();
          addRecent(site.id);
        }}
        aria-label={`直达 ${site.name}`}
        title={`直达 ${site.name}`}
        className={cn(
          "absolute right-2 top-2 flex size-6 items-center justify-center rounded-md text-muted-foreground/50 transition",
          "hover:bg-muted hover:text-brand group-hover:text-brand"
        )}
      >
        <ArrowUpRight className="size-3.5" />
      </a>
    </div>
  );
}
