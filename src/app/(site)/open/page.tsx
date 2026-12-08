import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, GitBranch, Lock, ShieldCheck, Terminal, X } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";
import { listPricingSkus } from "@/lib/pricing";
import { COMMERCE_ENABLED } from "@/lib/commerce";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("开源了什么，收什么费", settings),
    description:
      "前端壳完整开源：站点页、后台 CRUD、贴牌、部署运维、冒烟与单测全在仓库里；只有数据包与订单线索链路私有。边界写成配置，任何人可以跑命令复验。",
    alternates: { canonical: "/open" },
  };
}

/** 开源清单：只写能验证的，不写「部分开源」这种含糊话 */
const OPEN_ITEMS = [
  {
    title: "站点侧全部页面",
    paths: "src/app/(site)/ · src/components/",
    desc: "首页区块、分类、标签、排行榜、站点详情、搜索、收藏、投稿、评论。OneNav、WebStack 已经免费给的东西，藏着只会让人不用。",
  },
  {
    title: "后台 CRUD",
    paths: "src/app/(site)/admin/ · src/app/api/admin/",
    desc: "站点、分类、区块、标签增删改查，投稿与评论审核，广告位；设置页保存即生效，不用改代码重启。",
  },
  {
    title: "贴牌体系",
    paths: "src/lib/settings.ts · nav_setting 表",
    desc: "品牌名、主题色、字标、备案号、页脚署名全在后台配置，换一套壳不用碰源码。",
  },
  {
    title: "部署与运维",
    paths: "Dockerfile · compose*.yaml · deploy/ · scripts/migrate.mjs",
    desc: "一键起站、/setup 向导、版本化迁移、备份恢复、健康检查、告警 webhook、CSP 与安全响应头。",
  },
  {
    title: "质量资产",
    paths: "scripts/smoke.mjs · scripts/security-check.mjs · tests/",
    desc: "冒烟 151 项、单测 70 项、安全自检 30 项、数据体检 11 项。这是成本最低也最可信的品质证明，藏起来等于白做。",
  },
  {
    title: "登录与限流",
    paths: "src/lib/oauth.ts · src/lib/rate-limit.ts · src/middleware.ts",
    desc: "账号密码 + 六家 OAuth、公开写接口限流、下载令牌、会话校验。本该有的能力，不该当成卖点。",
  },
];

/** 私有清单：每条都写清「为什么不能公开」，不写「商业机密」这种空话 */
const CLOSED_ITEMS = [
  {
    title: "数据包本体",
    desc: "508 条站点数据是这个产品唯一被付费的东西，公开等于把商品送人。",
  },
  {
    title: "采集与清洗管线",
    desc: "采集器、去重、描述改写、风险分级、导出与校验和。它是生产引擎，同时决定数据版权口径，公开既让引擎贬值，也把风险摊到自己头上。",
  },
  {
    title: "订单、线索、漏斗",
    desc: "收款、留资、转化漏斗是这套壳的获客装置；开源壳的用户不需要它，开源只多一份维护负担。",
  },
  {
    title: "授权签发与客户台账",
    desc: "客户域名、交付批次、续费时间属于客户数据，跟源码无关。",
  },
];

const QUALITY = [
  ["151", "冒烟检查", "scripts/smoke.mjs"],
  ["70", "单元测试", "tests/*.test.mjs"],
  ["30", "安全自检", "scripts/security-check.mjs"],
  ["11", "数据体检", "scripts/verify-nav-data.mjs"],
];

export default async function OpenPage() {
  const settings = await getSettings();
  const skus = listPricingSkus(settings);

  return (
    <div className="space-y-5 pt-4 pb-10">
      <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-6 card-shadow sm:p-9">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="rounded-full border border-brand/20 bg-brand-soft px-2.5 py-1 text-brand">开源边界公开</span>
            <span className="rounded-full border border-border px-2.5 py-1">一条命令可复验</span>
            <span className="rounded-full border border-border px-2.5 py-1">许可：保留署名即可商用</span>
          </div>
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight text-foreground sm:text-[36px]">
            壳开源，数据收费。
            <span className="mt-1 block text-brand">边界写在配置里，不靠谁的自觉</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            很多「开源版」是把功能砍一半，再让你猜哪一半能用。这里反过来：把页面、后台、贴牌、部署、测试全部放出来，
            只留下真正值钱的数据与获客链路。{settings.brandName} 赚的是「替你省掉采集和改写」的钱，不是把代码锁起来的钱。
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/start#sample"
              className="inline-flex h-11 items-center gap-2 rounded-full gradient-brand px-6 text-sm font-medium text-white shadow-[0_12px_28px_-14px_rgba(241,64,75,0.75)]"
            >
              领 100 条样品 <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm text-foreground hover:border-brand/40"
            >
              先在网页里翻一遍
            </Link>
          </div>
        </div>
      </section>

      {/* 三块结构一目了然：开源 / 私有 / 质量，用户的第一个问题是「你到底给了我什么」 */}
      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs text-brand">
            <GitBranch className="size-4" /> 公开仓 navshell-core
          </div>
          <h2 className="mt-2 text-lg font-semibold text-foreground">这些现在就能拿</h2>
          <ul className="mt-4 space-y-3">
            {OPEN_ITEMS.map((item) => (
              <li key={item.title} className="rounded-xl border border-border/60 bg-muted/20 px-3.5 py-3">
                <div className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-brand" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground">{item.title}</div>
                    <code className="mt-0.5 block truncate text-[10px] text-muted-foreground">{item.paths}</code>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Lock className="size-4" /> 私有仓 navshell-cloud
          </div>
          <h2 className="mt-2 text-lg font-semibold text-foreground">这几块不开源</h2>
          <ul className="mt-4 space-y-3">
            {CLOSED_ITEMS.map((item) => (
              <li key={item.title} className="rounded-xl border border-dashed border-border/70 bg-muted/20 px-3.5 py-3">
                <div className="flex items-start gap-2">
                  <X className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="text-sm font-medium text-foreground">{item.title}</div>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {/* 授权不是防护，这一点直说：与其让对方绕过，不如别把成本花在这上面 */}
          <p className="mt-4 rounded-xl bg-muted/40 px-3.5 py-3 text-[11px] leading-5 text-muted-foreground">
            域名授权校验是明文可删的占位实现，我们清楚它挡不住谁，所以不在这上面再加防护；
            真正的约束是季度更新让旧包自然贬值，加上数据包绑定客户与域名。
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-foreground">敢开源，是因为测试跑得起来</h2>
            <p className="mt-1 text-xs text-muted-foreground">四个数字都对应仓库里的脚本，谁都能自己跑一遍。</p>
          </div>
          <code className="rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1 text-[10px] text-muted-foreground">
            pnpm test && pnpm smoke && pnpm security:check
          </code>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {QUALITY.map(([value, label, path]) => (
            <div key={label} className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
              <div className="text-2xl font-semibold text-foreground">{value}</div>
              <div className="mt-0.5 text-xs text-foreground/80">{label}</div>
              <code className="mt-1 block truncate text-[10px] text-muted-foreground">{path}</code>
            </div>
          ))}
        </div>
      </section>

      {/* 边界怎么落地：给命令和真实输出，比写十句「我们很规范」有用 */}
      <section className="rounded-2xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-semibold text-foreground">
              <ShieldCheck className="size-5 text-brand" /> 边界不是 `.gitignore`，是一条能失败的检查
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              `.gitignore` 只挡新增文件，挡不住公开页面 import 私有模块——有人把订单模块引进首页，它毫无反应。
              这里用一份配置声明归属，公开文件一旦引用私有模块，检查直接失败。
            </p>
          </div>
          <code className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1 text-[10px] text-muted-foreground">
            <Terminal className="size-3" /> node scripts/oss-boundary.mjs check
          </code>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-xl border border-border/70 bg-[#0f1117] p-4 text-[11px] leading-6 text-[#d7dae0]">
          <code>{`边界体检：公开 1917 个文件 / 私有 895 个 / 排除 8 个
覆盖件：5 个（公开仓用等价实现替换私有实现）
越界引用：0 条，公开部分可以独立编译。`}</code>
        </pre>
      </section>

      {/* 定价透明是资产：四档价格直接列在开源说明页，不藏在销售话术后面 */}
      {COMMERCE_ENABLED && (
        <section className="rounded-2xl border border-border/70 bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-foreground">四档明码标价</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                源码用户也能看到这四档：看得见价格，才知道自己要不要买、该买哪一档。
              </p>
            </div>
            <Link href="/pricing" className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
              完整对比与退款口径 <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {skus.map((sku) => (
              <div key={sku.id} className="rounded-xl border border-border/60 bg-muted/20 p-4">
                <div className="text-xs text-muted-foreground">{sku.name}</div>
                <div className="mt-1 text-xl font-semibold text-brand">
                  ¥{sku.price}
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">/ {sku.unit}</span>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{sku.tagline}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
        <div>
          <h2 className="text-base font-semibold text-foreground">看完还是不确定？先领样品，再决定</h2>
          <p className="mt-1 text-xs text-muted-foreground">留一个联系方式就能拿到 100 条样品与源码包，7 天有效，不自动扣费。</p>
        </div>
        <Link
          href="/start#sample"
          className="inline-flex h-10 items-center gap-2 rounded-full gradient-brand px-5 text-sm font-medium text-white"
        >
          去领取 <ArrowRight className="size-4" />
        </Link>
      </section>
    </div>
  );
}