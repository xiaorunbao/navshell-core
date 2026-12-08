"use client";

import { useRouter } from "next/navigation";
import { Flame, Search, Sparkles, Wrench } from "lucide-react";
import { useNavData } from "@/lib/nav/context";
import { useNavStore } from "@/lib/store";
import {
  buildEngineUrl,
  findEngine,
  groupOf,
  SEARCH_GROUPS,
  WEBMASTER_TOOLS,
} from "@/data/search-engines";
import { cn } from "@/lib/utils";

const ENGINES = [
  { label: "站内", url: "" },
  { label: "百度", url: "https://www.baidu.com/s?wd=" },
  { label: "Google", url: "https://www.google.com/search?q=" },
  { label: "Bing", url: "https://www.bing.com/search?q=" },
  { label: "知乎", url: "https://www.zhihu.com/search?type=content&q=" },
  { label: "GitHub", url: "https://github.com/search?q=" },
];

const HOT_WORDS = ["AI 写作", "AI 图像", "AI 视频", "效率工具", "网盘"];

export function HeroSearch() {
  const { total, blocks } = useNavData();
  const query = useNavStore((state) => state.query);
  const setQuery = useNavStore((state) => state.setQuery);
  const engine = useNavStore((state) => state.engine);
  const setEngine = useNavStore((state) => state.setEngine);
  const router = useRouter();

  // 当前引擎所属分组：分组标签点击只换组，组内若有多个引擎再显示第二排胶囊
  const activeGroup = groupOf(engine);
  const enginesInGroup = activeGroup.engines;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    const url = buildEngineUrl(findEngine(engine), value);
    if (url) {
      window.open(url, "_blank", "noopener");
      return;
    }
    if (value) {
      router.push(`/search?s=${encodeURIComponent(value)}`);
      return;
    }
    document.getElementById("blocks")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="relative flex min-h-[calc(100vh-11rem)] flex-col justify-center overflow-hidden px-1 py-10 sm:px-2 lg:min-h-[calc(100vh-13rem)] lg:py-12">
      <div className="relative mx-auto max-w-[780px]">
        {/* 第一排：六组搜索目的地（站内 / 常用 / 工具 / 社区 / 生活 / 求职） */}
        <div className="mb-2 flex justify-start overflow-x-auto no-scrollbar sm:justify-center">
          <div className="flex items-center gap-0.5 rounded-full bg-white/12 p-1 backdrop-blur-sm">
            {SEARCH_GROUPS.map((group) => (
              <button
                key={group.id}
                onClick={() => setEngine(group.engines[0].label)}
                className={cn(
                  "relative rounded-full px-3 py-1.5 text-xs transition sm:px-4",
                  activeGroup.id === group.id
                    ? "bg-white font-medium text-[#6a12cf] shadow-sm"
                    : "text-white/75 hover:text-white",
                )}
              >
                {group.label}
              </button>
            ))}
          </div>
        </div>

        {/* 第二排：组内具体站点，切组即切目的地 */}
        {enginesInGroup.length > 1 ? (
          <div className="mb-4 flex justify-start overflow-x-auto no-scrollbar sm:justify-center">
            <div className="flex items-center gap-1">
              {enginesInGroup.map((item) => (
                <button
                  key={item.label}
                  onClick={() => setEngine(item.label)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] transition",
                    engine === item.label
                      ? "border-white bg-white/90 font-medium text-[#6a12cf]"
                      : "border-white/20 bg-white/5 text-white/70 hover:bg-white/15 hover:text-white",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mb-4" />
        )}

        <div className="text-center text-white">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] text-white/85 backdrop-blur">
            <Sparkles className="size-3" />
            AI 工具与效率资源，一处直达
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[30px]">
            发现值得收藏的 AI 工具与网址导航
          </h1>
          <p className="mt-2 text-xs text-white/70 sm:text-sm">
            已收录 {total} 个优质站点 · 覆盖 AI、效率、素材与开发资源
          </p>
        </div>

        <form
          onSubmit={submit}
          className="mt-6 flex items-center gap-1 rounded-2xl bg-white p-1.5 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.5)]"
        >
          <Search className="ml-3 size-4 shrink-0 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索站点、工具或资源，例如“AI 写作”"
            className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm text-slate-700 outline-none placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="h-10 shrink-0 rounded-xl gradient-brand px-5 text-sm font-medium text-white shadow-[0_10px_24px_-10px_rgba(241,64,75,0.75)] transition hover:brightness-105 sm:px-7"
          >
            搜索
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/75">
          <Flame className="size-3.5 text-amber-200" />
          <span className="text-white/60">热门</span>
          {HOT_WORDS.map((word) => (
            <button
              key={word}
              onClick={() => {
                setQuery(word);
                router.push(`/search?s=${encodeURIComponent(word)}`);
              }}
              className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 transition hover:bg-white/20 hover:text-white"
            >
              {word}
            </button>
          ))}
        </div>

        {/* 站长工具：权重/友链/PING/死链/关键词挖掘，全部外链自查入口 */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 text-white/55">
            <Wrench className="size-3" />
            站长工具
          </span>
          {WEBMASTER_TOOLS.map((tool) => (
            <a
              key={tool.label}
              href={tool.url}
              target="_blank"
              rel="noopener noreferrer"
              title={tool.hint}
              className="rounded-full border border-white/15 px-2.5 py-1 text-white/70 transition hover:bg-white/15 hover:text-white"
            >
              {tool.label}
            </a>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[11px] text-white/65">
          <span>
            <b className="mr-1 text-base font-semibold text-white">{total}</b>
            收录站点
          </span>
          <span>
            <b className="mr-1 text-base font-semibold text-white">
              {blocks.length}
            </b>
            精选分类
          </span>
          <span>
            <b className="mr-1 text-base font-semibold text-white">每日</b>
            持续更新
          </span>
          <span className="hidden sm:inline">
            <b className="mr-1 text-base font-semibold text-white">100%</b>
            人工筛选
          </span>
        </div>
      </div>
    </section>
  );
}
