"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Download, FileJson, Package, ShieldCheck, Sparkles, Terminal } from "lucide-react";

/**
 * 公开版落地页（导出时替换私有实现，路径与 props 不变）。
 *
 * 与私有版的差别：没有留资表单，也没有埋点。
 * 公开仓没有线索库，表单提交无处可去；与其放一个会 404 的输入框，
 * 不如把「拿到东西」这件事做到底：样品和源码都直接给下载链接。
 *
 * 想收线索的人，自己接一个后端，把这张卡换成表单即可。
 */

/** 样品条目：与样品包字段对齐，只取展示需要的三项（名称 / 描述 / 主标签）。 */
export type SampleEntry = { name: string; desc: string; tag: string };

/** 库为空（全新实例）时的示意条目：只描述「一条数据长什么样」，不冒充真实站点。 */
const FALLBACK_SAMPLES: SampleEntry[] = [
  { name: "AI 工具集", desc: "按场景聚合的 AI 写作、绘画与对话工具，含一句用途说明。", tag: "AI 写作" },
  { name: "设计素材库", desc: "图标、字体与模板资源站，标注是否免费商用。", tag: "设计素材" },
  { name: "独立开发", desc: "出海 SaaS 与自建服务常用工具，附定价区间。", tag: "独立开发" },
  { name: "效率办公", desc: "团队协作与文档工具，按人数规模分类。", tag: "效率办公" },
  { name: "云服务比价", desc: "主机与对象存储的价格对照入口。", tag: "主机存储" },
  { name: "开源项目", desc: "可自建部署的开源项目索引，标注维护状态。", tag: "自建部署" },
  { name: "图标字体", desc: "常用图标库与中英文字体，标注授权范围。", tag: "素材" },
  { name: "出海工具", desc: "支付、邮件、分析等出海链路工具合集。", tag: "出海" },
];

const TONES = ["bg-[#f1404b]", "bg-[#7c5cff]", "bg-[#0ea5a6]", "bg-[#f59e0b]", "bg-[#2563eb]", "bg-[#64748b]"];

/** 公开仓自带的两条下载链路：都指向本地 /api，不依赖任何外部服务 */
const DOWNLOADS = [
  {
    href: "/api/sample/ai-tools-2026Q4?format=json",
    icon: FileJson,
    title: "100 条样品 JSON",
    desc: "字段与正式包一致，可直接对着改导入脚本。",
  },
  {
    href: "/api/source",
    icon: Terminal,
    title: "本版源码 zip",
    desc: "当前仓库的打包产物；也可以直接 git clone。",
  },
];

export function StartView({ brandName, samples }: { brandName: string; samples: SampleEntry[] }) {
  const entries = samples.length ? samples : FALLBACK_SAMPLES;
  const isPlaceholder = samples.length === 0;

  return (
    <div className="space-y-6 pb-10">
      {/* 首屏：一句话说清「拿到什么」，两个 CTA 分别指向样品与源码 */}
      <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-6 card-shadow sm:p-9">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-72 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="rounded-full border border-brand/20 bg-brand-soft px-2.5 py-1 text-brand">源码免费商用</span>
              <span className="rounded-full border border-border px-2.5 py-1">数据自带或自采</span>
              <span className="rounded-full border border-border px-2.5 py-1">Docker 一键起站</span>
            </div>
            <h1 className="mt-4 text-3xl font-semibold leading-tight text-foreground sm:text-[38px]">
              3 分钟起一个导航站，
              {/* 独立成块：避免长标题在「数」字处折行，把强调句拆成两半 */}
              <span className="mt-1 block text-brand">代码全给你，数据随你配</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
              {brandName} 的前端壳完整开放：站点页、后台、贴牌、部署脚本、冒烟与单测都在包里。
              不需要先留联系方式，直接下载；数据可以用自己的，也可以只拿样品对着字段自己采。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="/api/source"
                className="inline-flex h-11 items-center gap-2 rounded-full gradient-brand px-6 text-sm font-medium text-white shadow-[0_12px_28px_-14px_rgba(241,64,75,0.75)]"
              >
                下载源码 zip <ArrowRight className="size-4" />
              </a>
              <a
                href="#sample"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm text-foreground hover:border-brand/40"
              >
                看样品字段 <Package className="size-4" />
              </a>
            </div>
            {/* 信任条：可商用、无需注册、交付方式这些决定点不点的信息，不要藏进正文 */}
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
              {["源码可商用", "保留页脚署名即可", "无需注册，直接下载", "含冒烟与单测"].map((item) => (
                <span key={item} className="inline-flex items-center gap-1">
                  <CheckCircle2 className="size-3.5 text-brand" />
                  {item}
                </span>
              ))}
            </div>
            <div className="mt-6 grid max-w-xl grid-cols-2 gap-2.5 text-xs text-muted-foreground sm:grid-cols-4">
              {[
                ["100", "条样品条目"],
                ["3 分钟", "Docker 起站"],
                ["21 MB", "源码包体积"],
                ["0", "个必填表单"],
              ].map(([value, label]) => (
                <div key={label} className="rounded-xl border border-border/70 bg-muted/30 px-3 py-2">
                  <div className="text-lg font-semibold text-foreground">{value}</div>
                  <div className="mt-0.5">{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 右侧：把「点了会发生什么」直接摆出来，比任何文案都省一次决策 */}
          <div className="space-y-3">
            {DOWNLOADS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-4 transition hover:border-brand/40"
              >
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <item.icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    {item.title}
                    <Download className="size-3.5 text-muted-foreground transition group-hover:text-brand" />
                  </span>
                  <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">{item.desc}</span>
                </span>
              </a>
            ))}
            <p className="rounded-xl border border-dashed border-border/70 bg-muted/20 px-3.5 py-3 text-[11px] leading-5 text-muted-foreground">
              公开版不含线索库与收款，所以这里没有留资表单和下单按钮。
              要收线索，把这张卡换成一个自己的表单即可；接口契约见 <code className="text-foreground">docs/</code>。
            </p>
          </div>
        </div>
      </section>

      {/* 样品：先免费看 8 条，字段和导入后完全一致 */}
      <section id="sample" className="rounded-2xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="flex items-center gap-2 text-xs text-brand">
          <Download className="size-4" /> 样品 · 在线预览
        </div>
        <h2 className="mt-2 text-xl font-semibold text-foreground">先看 8 条，再决定要不要导入</h2>
        <p className="mt-2 text-xs leading-6 text-muted-foreground">
          {isPlaceholder
            ? "下面是样品条目的结构示意：名称、描述、主标签三件套，和你导入后的字段完全一致。"
            : "下面是样品包里的真实条目，描述只截取开头。完整 100 条与正式包同一套字段。"}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {entries.slice(0, 8).map((site, index) => (
            <li key={`${site.name}-row-${index}`} className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold text-white ${TONES[index % TONES.length]}`}
                >
                  {site.name.slice(0, 1)}
                </span>
                <span className="truncate text-xs font-medium text-foreground">{site.name}</span>
                <span className="ml-auto shrink-0 rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-muted-foreground">
                  {site.tag}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-5 text-muted-foreground">{site.desc}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {isPlaceholder ? "导入真实数据后，这里会换成库内的前 8 条。" : "以上条目来自当前站点库，导入后即为你自己的数据。"}
        </p>
      </section>

      {/* 三个价值点：只讲前台能力与许可，后台已不在源码包内 */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: Terminal,
            title: "3 分钟起站",
            desc: "Docker Compose 起 web + MySQL + 反向代理，容器启动自动跑迁移，空库也能直接上线。",
          },
          {
            icon: Sparkles,
            title: "前台能力齐全",
            desc: "站点/分类/标签/区块、搜索、排行榜、热搜、收藏、评论、投稿表单都在，不用另搭 CMS。",
          },
          {
            icon: ShieldCheck,
            title: "许可边界清楚",
            desc: "源码可商用、可改、可自部署，保留页脚署名；数据请使用自有或已获授权的来源。",
          },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-border/70 bg-card p-5">
            <item.icon className="size-5 text-brand" />
            <h2 className="mt-3 text-base font-semibold text-foreground">{item.title}</h2>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{item.desc}</p>
          </div>
        ))}
      </section>

      {/* 起站步骤：只留三步 */}
      <section id="deploy" className="rounded-2xl border border-border/70 bg-card p-5 sm:p-7">
        <details open>
          <summary className="flex cursor-pointer flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-foreground">从空服务器到能访问，三步</h2>
              <p className="mt-1 text-xs text-muted-foreground">源码免费，直接下载；保留页脚署名即可商用，数据自备。</p>
            </div>
            <Link href="/open" className="text-xs text-brand hover:underline">
              开源边界说明 →
            </Link>
          </summary>
          <ol className="mt-5 grid gap-3 md:grid-cols-3">
            {[
              ["01", "拿到源码", "下载 zip 或直接 git clone；解压后就是一个完整的 Next 项目。"],
              ["02", "填环境变量", "复制 .env.example 为 .env，填 MySQL 连接与 NAV_AUTH_SECRET；品牌名与主色存在 nav_setting 表里。"],
              ["03", "一条命令起站", "docker compose up -d，容器启动自动执行迁移；curl 一下 /api/health 确认就绪。"],
            ].map(([no, title, desc]) => (
              <li key={no} className="rounded-xl border border-border/60 bg-muted/20 p-4">
                <div className="flex items-center gap-2 text-xs text-brand">
                  <span className="font-mono">{no}</span>
                  <span className="font-medium text-foreground">{title}</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{desc}</p>
              </li>
            ))}
          </ol>
          <pre className="mt-5 overflow-x-auto rounded-xl border border-border/70 bg-[#0f1117] p-4 text-[12px] leading-6 text-[#d7dae0]">
            <code>{`cp .env.example .env
docker compose up -d
curl -s http://localhost:8080/api/health`}</code>
          </pre>
        </details>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["源码能商用吗？", "可以商用、修改、自部署与再分发，保留页脚署名即可。"],
          ["数据从哪来？", "用你自己的数据，或按样品里的字段格式自行采集；仓库不含数据包。"],
          ["不会部署怎么办？", "按三步命令自助，仓库里的部署文档写了每一步和常见故障处理。"],
        ].map(([q, a]) => (
          <div key={q} className="rounded-2xl border border-border/70 bg-card p-5">
            <h3 className="text-sm font-semibold text-foreground">{q}</h3>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">{a}</p>
          </div>
        ))}
      </section>
    </div>
  );
}