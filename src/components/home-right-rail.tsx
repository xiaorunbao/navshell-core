"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Globe, MessageCircle, RefreshCw, Rss, Send, Sparkles } from "lucide-react";
import { SidebarRankCard } from "@/components/sidebar-rank-card";
import { HOT_FALLBACK, type HotBoard } from "@/data/hotnews";
import { useNavData } from "@/lib/nav/context";
import { useSettings } from "@/components/settings-provider";
import { cn } from "@/lib/utils";

/** 推广卡：紫色渐变 banner，对应原型右栏顶部的品牌宣传位。 */
export function PromoCard() {
  const settings = useSettings();
  return (
    <section className="overflow-hidden rounded-[10px] bg-[linear-gradient(115deg,#3a0a6e_0%,#7b17c9_45%,#a026e0_100%)] p-4 text-white shadow-[0_1px_3px_rgba(20,20,30,0.06)]">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-white/15 text-[13px] font-semibold ring-1 ring-white/25">
          io
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium">{settings.brandName}</p>
          <p className="text-[11px] text-white/70">开箱即用的导航站</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 text-white/75">
        {[MessageCircle, Send, Rss, Globe].map((Icon, index) => (
          <Icon key={index} className="size-4" />
        ))}
      </div>
    </section>
  );
}

/** 全站收录统计卡：只展示网址站真正有的三项，不再挂文章 / 书籍这类已下线的入口。 */
export function StatsCard() {
  const { blocks, total } = useNavData();
  const stats = useMemo(() => {
    return [
      { label: "收录网址", value: total, tone: "text-[#e8453c] border-[#f6c9c9] bg-[#fdf3f3]" },
      { label: "精选分类", value: blocks.length, tone: "text-[#3d7ee0] border-[#cfe0f7] bg-[#f2f7fe]" },
      { label: "内容更新", value: "每日", tone: "text-[#2aa97b] border-[#c9ebd9] bg-[#f0fbf5]" },
    ];
  }, [blocks.length, total]);

  const [lead, ...rest] = stats;

  return (
    <section className="rounded-[10px] bg-card p-3 shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
      <div className={cn("flex items-baseline gap-2 rounded-[6px] border px-3 py-2.5", lead.tone)}>
        <span className="text-[22px] font-semibold leading-none tabular-nums">{lead.value}</span>
        <span className="text-[11px] opacity-90">{lead.label}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        {rest.map((item) => (
          <div
            key={item.label}
            className={cn("rounded-[6px] border py-2 text-center", item.tone)}
          >
            <p className="text-[15px] font-semibold leading-none tabular-nums">{item.value}</p>
            <p className="mt-1 text-[10px] opacity-80">{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 汇率卡：原型为「1 外币 = ? 人民币」的换算表，本地为演示汇率，接入接口后替换数据源。 */
function RateCard() {
  const rows = [
    { code: "USD", name: "美元", value: "6.8621", dot: "#3b5bdb" },
    { code: "EUR", name: "欧元", value: "7.4218", dot: "#4c6ef5" },
    { code: "JPY", name: "日元", value: "0.0453", dot: "#f03e3e" },
    { code: "HKD", name: "港币", value: "0.8826", dot: "#e8590c" },
    { code: "GBP", name: "英镑", value: "8.7345", dot: "#c92a2a" },
    { code: "AUD", name: "澳元", value: "4.4127", dot: "#7048e8" },
  ];

  return (
    <section className="rounded-[10px] bg-card px-3.5 pb-2.5 pt-3 shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
      <div className="flex items-center gap-1.5">
        <Sparkles className="size-3.5 text-[#e8555f]" />
        <h3 className="text-[13px] font-medium text-foreground">汇率</h3>
        <span className="ml-auto text-[10px] text-muted-foreground">演示数据</span>
      </div>

      <div className="mt-2 divide-y divide-border/40">
        {rows.map((row) => (
          <div key={row.code} className="flex items-center gap-2 py-[7px] text-[12px]">
            <span className="size-2 rounded-full" style={{ backgroundColor: row.dot }} />
            <span className="min-w-0 truncate text-foreground">
              {row.name}
              <span className="ml-1 text-[10px] text-muted-foreground">{row.code}</span>
            </span>
            <span className="ml-auto tabular-nums text-foreground/80">{row.value}</span>
          </div>
        ))}
      </div>

      <div className="mt-1 flex items-center justify-between border-t border-border/40 pt-2 text-[10px] text-muted-foreground">
        <span>1 外币 = ? 人民币</span>
        <span className="tabular-nums">2026-11-21</span>
      </div>
    </section>
  );
}

/**
 * 热点榜：数据来自 /api/hotnews（服务端实时拉百度热搜，5 分钟缓存）。
 * 拉不到就显示空榜提示，不再用示例文案假装新闻。
 */
function HotNewsCard() {
  const [boards, setBoards] = useState<HotBoard[]>(HOT_FALLBACK);
  const [source, setSource] = useState(HOT_FALLBACK[0].id);
  const [spinning, setSpinning] = useState(false);

  const load = useCallback(async () => {
    setSpinning(true);
    try {
      const res = await fetch("/api/hotnews", { cache: "no-store" });
      const json = (await res.json()) as { boards?: HotBoard[] };
      if (json.boards?.length) setBoards(json.boards);
    } catch {
      // 网络失败保留空榜，下一次刷新再试
    } finally {
      window.setTimeout(() => setSpinning(false), 600);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const current = boards.find((item) => item.id === source) ?? boards[0];
  const live = current?.live && current.items.length > 0;

  return (
    <section className="overflow-hidden rounded-[10px] bg-card shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
      <div className="flex items-center gap-1 px-3.5 pt-3">
        {boards.map((item) => (
          <button
            key={item.id}
            onClick={() => setSource(item.id)}
            className={cn(
              "rounded-[4px] px-2 py-[3px] text-[12px] transition",
              source === item.id
                ? "bg-[#fdeaea] font-medium text-[#e8453c] dark:bg-brand-soft dark:text-brand"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
        <button
          onClick={() => void load()}
          aria-label="刷新热榜"
          className="ml-auto text-muted-foreground transition hover:text-brand"
        >
          <RefreshCw className={cn("size-3.5", spinning && "animate-spin")} />
        </button>
      </div>

      <div className="mt-2 px-3.5 pb-2.5">
        {live ? (
          current.items.slice(0, 9).map((item, index) => (
            <Link
              key={`${item.word}-${index}`}
              href={item.url ?? `/search?q=${encodeURIComponent(item.word)}`}
              target={item.url ? "_blank" : undefined}
              rel={item.url ? "noopener noreferrer" : undefined}
              className="flex items-start gap-2 rounded-[4px] py-[5px] transition hover:bg-muted/50"
            >
              <span
                className={cn(
                  "mt-[1px] w-3 shrink-0 text-center text-[11px] font-semibold tabular-nums",
                  index === 0
                    ? "text-[#e8453c]"
                    : index === 1
                      ? "text-[#e8842f]"
                      : index === 2
                        ? "text-[#d9a34a]"
                        : "text-muted-foreground/70"
                )}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px] text-foreground/85">
                {item.word}
              </span>
              {item.hot ? (
                <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/70">{item.hot}</span>
              ) : null}
            </Link>
          ))
        ) : (
          <p className="px-1 py-6 text-center text-[11px] text-muted-foreground">
            实时热榜暂不可用，点右上角刷新重试
          </p>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border/40 px-3.5 py-2 text-[11px] text-muted-foreground">
        <span>{live ? "数据来自百度热搜 · 5 分钟缓存" : "等待接口恢复"}</span>
        <Link href="/hotnews" className="inline-flex items-center gap-0.5 hover:text-brand">
          今日热点
          <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </section>
  );
}

/**
 * 首页右侧栏：推广 / 统计 / 汇率 / 热点榜 / 网址榜，顺序对齐原型。
 * 外层 aside 只作栅格列占位；内层容器 sticky 吸附在右侧，
 * 高度受主列约束——随主列滚动到底部即自然停止，不会越过低部广告位。
 */
export function HomeRightRail({ className }: { className?: string }) {
  return (
    <aside className={cn("hidden min-w-0 min-[1200px]:block", className)}>
      {/* top-24 = 导航栏 80px + 16px 呼吸间距；限高后内部滚动，卡片不被压缩 */}
      <div className="sticky top-24 space-y-3 max-h-[calc(100vh-7rem)] overflow-y-auto no-scrollbar">
        <PromoCard />
        <StatsCard />
        <RateCard />
        <HotNewsCard />
        <SidebarRankCard />
      </div>
    </aside>
  );
}
