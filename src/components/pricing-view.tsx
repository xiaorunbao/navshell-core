"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Check, CheckCircle2, ClipboardCopy, FileText } from "lucide-react";
import type { PricingSku } from "@/lib/pricing";
import { PricingCompare } from "@/components/pricing-compare";

/**
 * 公开版定价页（导出时替换私有实现，路径与 props 不变）。
 *
 * 与私有版的差别：没有下单表单。
 * 公开仓没有订单表、没有收款渠道，硬放一个「提交订单」只会 404；
 * 这里改成生成一张可以直接发给客户的报价单——同一批信息，换个能被使用的形态。
 *
 * 想接自己的订单系统：把下面的 <QuotePanel> 换成表单，POST 到你自己的接口即可。
 */

/** 按钮文案随档位变：定制与代部署是「约人」，标品才是「报价」。 */
const CTA_LABEL: Record<string, string> = {
  "data-standard": "选这一档出报价",
  "data-subscribe": "选这一档出报价",
  "custom-import": "选这一档谈口径",
  "deploy-service": "选这一档约时间",
};

type SkuCardProps = {
  sku: PricingSku;
  active: boolean;
  /** 主推位：占两格、放大价格，充当价格锚点 */
  featured?: boolean;
  onSelect: () => void;
};

/** 单个档位卡：徽标放标题行，避免绝对定位被卡片边缘裁掉。 */
function SkuCard({ sku, active, featured = false, onSelect }: SkuCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative flex h-full flex-col rounded-2xl border p-5 text-left transition ${
        active ? "border-brand shadow-[0_8px_28px_rgba(241,64,75,0.14)]" : "border-border/70 hover:border-brand/40"
      } ${featured ? "bg-brand-soft/30 md:col-span-2" : "bg-card"}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className={`${featured ? "text-lg" : "text-base"} font-semibold text-foreground`}>{sku.name}</h2>
          {sku.badge && (
            <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-normal text-white">{sku.badge}</span>
          )}
        </div>
        {active && <BadgeCheck className="size-4 text-brand" />}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{sku.tagline}</p>
      <p className="mt-2 text-[11px] leading-5 text-brand">{sku.audience}</p>
      <div className="mt-3 flex items-baseline gap-1">
        <span className={`${featured ? "text-3xl" : "text-2xl"} font-semibold text-brand`}>¥{sku.price}</span>
        <span className="text-xs text-muted-foreground">/ {sku.unit}</span>
      </div>
      {sku.deposit !== null && (
        <p className="mt-1 text-[11px] text-muted-foreground">先付定金 ¥{sku.deposit}，交付前结清尾款</p>
      )}
      <ul
        className={`mt-4 grid flex-1 gap-1.5 text-xs leading-5 text-muted-foreground ${featured ? "sm:grid-cols-2" : ""}`}
      >
        {sku.features.map((feature) => (
          <li key={feature} className="flex gap-1.5">
            <span className="text-brand">·</span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <span
        className={`mt-4 inline-flex h-9 items-center justify-center rounded-lg text-xs font-medium ${
          active ? "gradient-brand text-white" : "border border-border text-foreground"
        }`}
      >
        {CTA_LABEL[sku.id] ?? "选择这一档"}
      </span>
    </button>
  );
}

/** 报价单文本：价格、单位、定金、包含项一次说清，发给客户就能当附件 */
function buildQuote(sku: PricingSku | undefined, brandName: string, payee?: string) {
  if (!sku) return "";
  const lines = [
    `${brandName} · 服务报价单`,
    "",
    `服务名称：${sku.name}`,
    `价格：¥${sku.price} / ${sku.unit}`,
    sku.deposit !== null ? `定金：¥${sku.deposit}（交付前结清尾款）` : "定金：无",
    `适用对象：${sku.audience}`,
    "",
    "包含内容：",
    ...sku.features.map((feature) => `  · ${feature}`),
    "",
    "说明：",
    "  · 本报价单为要约邀请，最终以双方确认的合同或订单为准。",
    "  · 数据请使用自有或已获授权的来源；不接受整库搬运他人整理的数据。",
    payee ? `  · 对接方式：${payee}` : "  · 对接方式：见页脚联系方式。",
  ];
  return lines.join("\n");
}

/**
 * 定价页：价值量化 + 四档卡片 + 对比表 + 报价单。
 * 价格由服务端传入（存在 nav_setting 里），客户端只负责选择与生成文本。
 */
export function PricingView({ skus, brandName, payee }: { skus: PricingSku[]; brandName: string; payee?: string }) {
  const [selected, setSelected] = useState(skus.find((sku) => sku.badge)?.id ?? skus[0]?.id ?? "");
  const [copied, setCopied] = useState(false);

  const current = useMemo(() => skus.find((sku) => sku.id === selected) ?? skus[0], [selected, skus]);
  // 前两档是标品（标准包 + 订阅），后两档需要先谈口径，收进折叠区
  const primarySkus = skus.slice(0, 2);
  const secondarySkus = skus.slice(2);
  const quote = useMemo(() => buildQuote(current, brandName, payee), [current, brandName, payee]);

  async function copyQuote() {
    try {
      await navigator.clipboard.writeText(quote);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // 非 https 环境没有剪贴板权限：下面的文本框仍可手动全选复制
      setCopied(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border/70 bg-card p-5 card-shadow sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="rounded-full border border-brand/20 bg-brand-soft px-2 py-0.5 text-brand">前端壳永久免费</span>
          <span>只对数据包与定制服务收费</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold text-foreground">先免费把站跑起来，再按需买数据</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          {brandName} 的源码可免费商用（保留署名）。数据包按档付费，人工确认收款后开通，
          交付前可先看样品。下方价格为当前版本口径，调价会提前 15 天在站内公告。
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            ["四档", "标品 / 订阅 / 定制 / 代部署"],
            ["人工确认", "不自动扣费"],
            ["先看样品", "字段与正式包一致"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2">
              <div className="text-base font-semibold text-brand">{value}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          不确定选哪档？先看{" "}
          <Link href="/start#sample" className="text-brand hover:underline">
            样品条目
          </Link>
          ，四档差异见下方对比表。
        </p>
      </section>

      {/* 主推两档并排：标准包占两格做视觉锚点，订阅紧挨；定制/代部署收进折叠区 */}
      <div className="grid gap-4 md:grid-cols-3">
        {primarySkus.map((sku, index) => (
          <SkuCard
            key={sku.id}
            sku={sku}
            active={sku.id === selected}
            featured={index === 0}
            onSelect={() => setSelected(sku.id)}
          />
        ))}
      </div>

      {secondarySkus.length > 0 && (
        <details className="group rounded-2xl border border-border/70 bg-card px-5 py-4">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>还需要定制采集或代部署？展开看另外两档（按需求报价，先谈口径）</span>
            <span className="inline-flex items-center gap-1 text-brand">
              展开
              <span className="inline-block transition group-open:rotate-180">▾</span>
            </span>
          </summary>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {secondarySkus.map((sku) => (
              <SkuCard key={sku.id} sku={sku} active={sku.id === selected} onSelect={() => setSelected(sku.id)} />
            ))}
          </div>
        </details>
      )}

      <PricingCompare skus={skus} />

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/20 bg-brand-soft/40 px-5 py-4">
        <div className="text-xs leading-6 text-foreground">
          还在犹豫？先把源码跑起来，用自己的数据试一遍。
          <span className="ml-1 text-muted-foreground">样品与正式包同一套字段。</span>
        </div>
        <Link
          href="/start#sample"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand/30 bg-card px-4 text-xs font-medium text-brand hover:border-brand"
        >
          <CheckCircle2 className="size-3.5" /> 看样品字段
        </Link>
      </section>

      {/* 报价单：公开版没有订单系统，给一张能直接发给客户的文本 */}
      <section className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-2xl border border-border/70 bg-card p-5 card-shadow">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <FileText className="size-4 text-brand" /> 报价单
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            当前选择：{current ? `${current.name} · ¥${current.price} / ${current.unit}` : "请选择服务"}
          </p>
          <pre className="mt-4 max-h-[320px] overflow-auto whitespace-pre-wrap rounded-xl border border-border/70 bg-muted/20 p-4 text-[11px] leading-6 text-foreground">
            {quote || "先在下方选择一档服务，报价单会自动生成。"}
          </pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyQuote}
              disabled={!quote}
              className="inline-flex h-10 items-center gap-2 rounded-lg gradient-brand px-4 text-sm font-medium text-white disabled:opacity-60"
            >
              {copied ? <Check className="size-4" /> : <ClipboardCopy className="size-4" />}
              {copied ? "已复制" : "复制报价单"}
            </button>
            <Link
              href="/submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-foreground hover:border-brand/40"
            >
              走投稿表单留言
            </Link>
          </div>
        </div>

        <aside className="rounded-2xl border border-border/70 bg-card p-5 card-shadow">
          <h2 className="text-base font-semibold text-foreground">怎么成交？</h2>
          <ol className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground">
            <li>1. 选择档位，复制上面的报价单。</li>
            <li>2. 把报价单发给对方，确认范围与交付时间。</li>
            <li>3. 收款与开通由你自己的流程完成（本版不含订单与支付）。</li>
            <li>4. 交付后按约定提供更新或调整。</li>
          </ol>
          <div className="mt-4 rounded-lg border border-dashed border-border/70 bg-muted/30 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
            想接自己的订单系统：把这里的报价单换成表单，POST 到自己的接口即可。
            公开版刻意不内置收款，避免给自部署的人增加配置负担。
          </div>
        </aside>
      </section>

      <section className="space-y-2 rounded-2xl border border-border/60 bg-muted/20 px-5 py-4 text-[11px] leading-6 text-muted-foreground">
        <p>
          合规边界：定制采集只采集公开可索引的信息，不整库搬运他人整理的数据；客户自有数据迁移需签署《迁移授权书》，
          只迁移信息架构、分类树与字段结构，内容由客户自备或另行采集。
        </p>
        <p>
          交付口径：
          <Link href="/refund" className="mx-1 text-brand hover:underline">
            退款与交付说明
          </Link>
          写清了什么情况可退、什么情况不退。价格随数据量调整，调价提前 15 天在站内公告。
        </p>
      </section>
    </div>
  );
}