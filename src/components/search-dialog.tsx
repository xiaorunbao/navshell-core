"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CornerDownLeft, Search, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SiteIcon } from "@/components/site-icon";
import { hostname } from "@/lib/search";
import { sitePath } from "@/lib/site";
import { useNavStore } from "@/lib/store";
import { useNavData } from "@/lib/nav/context";
import { buildEngineUrl, SEARCH_GROUPS } from "@/data/search-engines";
import type { NavSite } from "@/data/nav";

const QUICK = ["在线配色", "AI 工具", "素材", "网盘", "设计团队"];

/** 弹窗里只放高频外链引擎（常用 + 社区），求职/生活这类低频组留给首页英雄区。 */
const EXTERNAL_ENGINES = SEARCH_GROUPS.filter((group) => group.id === "common" || group.id === "community").flatMap(
  (group) => group.engines
);

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { hotSiteIds, total } = useNavData();
  const [value, setValue] = useState("");
  const [results, setResults] = useState<NavSite[]>([]);
  const [hot, setHot] = useState<NavSite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const addRecent = useNavStore((state) => state.addRecent);

  const handleOpenChange = (next: boolean) => {
    if (!next) setValue("");
    onOpenChange(next);
  };

  // 热门位：壳里只有 id，站点详情走批量接口（不在首屏掺进全站数据）
  useEffect(() => {
    if (!open || hot.length) return;
    const ids = hotSiteIds.slice(0, 5);
    if (!ids.length) return;
    fetch(`/api/nav/sites?ids=${ids.join(",")}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items: NavSite[] }) => setHot(data.items ?? []))
      .catch(() => setHot([]));
  }, [open, hotSiteIds, hot.length]);

  // 输入 200ms 防抖后请求服务端搜索
  useEffect(() => {
    const q = value.trim();
    if (!q) {
      setResults([]);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/nav/search?q=${encodeURIComponent(q)}&size=9`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((data: { items?: NavSite[] }) => {
          setResults(data.items ?? []);
          setError(null);
        })
        .catch((err: Error) => {
          if (err.name === "AbortError") return;
          setResults([]);
          setError("搜索服务暂不可用，请稍后重试");
        })
        .finally(() => setLoading(false));
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [value]);

  const shown = useMemo(() => (value.trim() ? results : hot), [value, results, hot]);

  /** id 用于最近访问与收藏，slug 才是详情页路由片段，两者不能混用 */
  const pick = (id: string, slug: string) => {
    addRecent(id);
    onOpenChange(false);
    router.push(sitePath(slug));
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0 sm:max-w-[620px]"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>站内搜索</DialogTitle>
          <DialogDescription>搜索站点、分类与标签</DialogDescription>
        </DialogHeader>

        <div className="brand-hairline h-[3px] w-full shrink-0" />

        <div className="flex items-center gap-3 border-b px-4">
          <Search className="size-4 text-muted-foreground" />
          <Input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && shown[0]) pick(shown[0].id, shown[0].slug);
              if (event.key === "Escape") onOpenChange(false);
            }}
            placeholder="搜索站点、工具或标签，例如“配色”"
            className="h-12 w-full border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
          <kbd className="hidden rounded-md border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-2">
          {!value.trim() && (
            <div className="flex flex-wrap items-center gap-1.5 px-2 py-2">
              <Sparkles className="size-3.5 text-brand" />
              <span className="mr-1 text-xs text-muted-foreground">热门搜索</span>
              {QUICK.map((item) => (
                <button
                  key={item}
                  onClick={() => setValue(item)}
                  className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground transition hover:bg-accent hover:text-accent-foreground"
                >
                  {item}
                </button>
              ))}
            </div>
          )}

          <p className="px-2 pb-1 pt-2 text-[11px] uppercase tracking-wider text-muted-foreground">
            {value.trim() ? `搜索结果 · ${shown.length}` : "大家都在看"}
          </p>

          {error ? (
            <div className="px-2 py-10 text-center text-sm text-muted-foreground">{error}</div>
          ) : (
            <div className="space-y-1">
              {shown.map((site) => (
                <button
                  key={site.id}
                  onClick={() => pick(site.id, site.slug)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-muted"
                >
                  <SiteIcon site={site} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {site.name}
                      </span>
                      <span className="shrink-0 rounded-full border border-brand/15 bg-brand-soft px-1.5 py-0.5 text-[10px] text-brand">
                        {site.subs[0] ?? "站点"}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {site.desc}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:block">
                    {hostname(site.url)}
                  </span>
                  <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                </button>
              ))}
              {!loading && shown.length === 0 && (
                <div className="px-2 py-10 text-center text-sm text-muted-foreground">
                  {value.trim() ? "没有找到相关站点，换个关键词试试" : "热门位加载中…"}
                </div>
              )}
              {loading && (
                <div className="px-2 py-4 text-center text-xs text-muted-foreground">搜索中…</div>
              )}
            </div>
          )}
        </div>

        {/* 站内结果之外补一条「去全网搜」：把已输入的关键词直接带到外部引擎 */}
        {value.trim() ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t px-4 py-2">
            <span className="mr-1 text-[11px] text-muted-foreground">去全网搜</span>
            {EXTERNAL_ENGINES.map((item) => (
              <a
                key={item.label}
                href={buildEngineUrl(item, value)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground transition hover:border-brand hover:text-brand"
              >
                {item.label}
              </a>
            ))}
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Sparkles className="size-3 text-brand" />
            共收录 {total} 个优质站点
          </span>
          <span className="flex items-center gap-1">
            Enter 查看详情
            <ArrowUpRight className="size-3" />
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

