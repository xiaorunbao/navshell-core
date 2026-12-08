"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Package, Search } from "lucide-react";
import { COMMERCE_ENABLED } from "@/lib/commerce";

/** 一条样品：与样品包字段对齐，只留展示需要的四项 */
export type DemoEntry = { name: string; desc: string; host: string; tag: string };

const TONES = ["bg-[#f1404b]", "bg-[#7c5cff]", "bg-[#0ea5a6]", "bg-[#f59e0b]", "bg-[#2563eb]", "bg-[#64748b]"];
const PAGE_SIZE = 30;

/**
 * 样品试玩：搜索 + 标签筛选 + 分页，全部在本地过滤。
 * 100 条数据一次传进来（约 40KB），不再为每次筛选打一次接口——
 * 试玩页的目标是「快速翻」，任何一次网络等待都在劝退。
 */
export function DemoView({
  entries,
  brandName,
  sourceLabel,
}: {
  entries: DemoEntry[];
  brandName: string;
  sourceLabel: string;
}) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("全部");
  const [limit, setLimit] = useState(PAGE_SIZE);

  // 标签按出现次数排序，只留前 10 个：筛选条太长反而没人点
  const tags = useMemo(() => {
    const counter = new Map<string, number>();
    for (const entry of entries) counter.set(entry.tag, (counter.get(entry.tag) ?? 0) + 1);
    return ["全部", ...[...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name]) => name)];
  }, [entries]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (tag !== "全部" && entry.tag !== tag) return false;
      if (!keyword) return true;
      return (
        entry.name.toLowerCase().includes(keyword) ||
        entry.desc.toLowerCase().includes(keyword) ||
        entry.host.toLowerCase().includes(keyword)
      );
    });
  }, [entries, query, tag]);

  const visible = filtered.slice(0, limit);

  /** 切换筛选时把「已加载到第几条」重置，否则换了标签还是空列表 */
  function resetAnd(fn: () => void) {
    fn();
    setLimit(PAGE_SIZE);
  }

  return (
    <div className="space-y-5 pb-10">
      <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-6 card-shadow sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="rounded-full border border-brand/20 bg-brand-soft px-2.5 py-1 text-brand">免注册试玩</span>
              <span className="rounded-full border border-border px-2.5 py-1">数据来源：{sourceLabel}</span>
            </div>
            <h1 className="mt-4 text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
              先在这翻 100 条，
              <span className="text-brand">再决定要不要买 508 条</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
              {brandName} 的数据包不卖「一个 JSON 文件」，卖的是别人替你采完、改写完、去重完的结果。
              这一页就是样品包的全部内容，搜索和筛选都能用，不用下载也能判断值不值。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/start#sample"
              className="inline-flex h-10 items-center gap-2 rounded-full gradient-brand px-5 text-sm font-medium text-white"
            >
              领 100 条样品 <ArrowRight className="size-4" />
            </Link>
            {COMMERCE_ENABLED && (
              <Link
                href="/pricing"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm text-foreground hover:border-brand/40"
              >
                看四档价格
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => resetAnd(() => setQuery(event.target.value))}
              placeholder="搜站点名、描述或域名，例如「视频」「draw」"
              className="h-full w-full bg-transparent text-sm text-foreground outline-none"
              maxLength={60}
            />
          </label>
          <span className="text-xs text-muted-foreground">
            共 {entries.length} 条，当前命中 <span className="text-foreground">{filtered.length}</span> 条
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((item) => {
            const active = item === tag;
            return (
              <button
                key={item}
                type="button"
                onClick={() => resetAnd(() => setTag(item))}
                aria-pressed={active}
                className={`h-7 rounded-full border px-3 text-[11px] transition ${
                  active
                    ? "border-brand/30 bg-brand-soft text-brand"
                    : "border-border/70 text-muted-foreground hover:border-brand/30 hover:text-foreground"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {visible.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-10 text-center text-sm text-muted-foreground">
            没有命中的站点，换个词试试；样品里没有的，标准包里大概率有。
          </div>
        ) : (
          <ul className="mt-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((entry, index) => (
              <li
                key={`${entry.name}-${index}`}
                className="rounded-xl border border-border/60 bg-muted/20 p-3 transition hover:border-brand/30 hover:bg-card"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white ${
                      TONES[index % TONES.length]
                    }`}
                  >
                    {entry.name.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{entry.name}</span>
                  <span className="shrink-0 rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-muted-foreground">
                    {entry.tag}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-muted-foreground">{entry.desc || "暂无描述"}</p>
                {entry.host ? (
                  <p className="mt-1.5 truncate font-mono text-[10px] text-muted-foreground/70">{entry.host}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {filtered.length > visible.length && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setLimit((value) => value + PAGE_SIZE)}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-5 text-xs text-foreground hover:border-brand/40"
            >
              再看 {Math.min(PAGE_SIZE, filtered.length - visible.length)} 条
            </button>
          </div>
        )}
      </section>

      {/* 试玩之后必须给下一步：看完就走是最常见的流失路径 */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "样品（这 100 条）",
            desc: "免费，含名称、描述、主标签与域名；不含更新，可直接导入自己的站。",
            action: { label: "领取完整样品", href: "/start#sample" },
          },
          {
            title: COMMERCE_ENABLED ? "标准包 508 条" : "标准包",
            desc: COMMERCE_ENABLED
              ? "¥299 一次性，含图标、校验和与导入脚本，附 1 次季度更新。"
              : "含图标、校验和与导入脚本，按需采购。",
            action: { label: COMMERCE_ENABLED ? "看价格与口径" : "了解交付内容", href: "/pricing" },
          },
          {
            title: "源码（免费商用）",
            desc: "前端壳完整开放：页面、后台、贴牌、部署脚本全在里面，保留署名即可商用。",
            action: { label: "看开源了什么", href: "/open" },
          },
        ].map((item) => (
          <div key={item.title} className="flex flex-col rounded-2xl border border-border/70 bg-card p-5">
            <Package className="size-4 text-brand" />
            <h2 className="mt-3 text-sm font-semibold text-foreground">{item.title}</h2>
            <p className="mt-1.5 flex-1 text-xs leading-6 text-muted-foreground">{item.desc}</p>
            <Link href={item.action.href} className="mt-3 inline-flex items-center gap-1 text-xs text-brand hover:underline">
              {item.action.label} <ArrowRight className="size-3.5" />
            </Link>
          </div>
        ))}
      </section>
    </div>
  );
}