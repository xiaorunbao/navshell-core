import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Ban, Clock3, ReceiptText, RotateCcw, Send } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";
import { EXPIRING_WINDOW_DAYS, LISTING_DAYS } from "@/lib/submissions";
import { COMMERCE_ENABLED } from "@/lib/commerce";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("收录规则", settings),
    description: `${settings.brandName} 收录什么、不收录什么、多久审核、到期与退款口径，全部写在这里。`,
  };
}

/** 规则条款集中一处维护：前台页面与后台审核口径同源，避免"页面说一套、后台做一套"。 */
const SECTIONS = [
  {
    icon: BadgeCheck,
    title: "能收什么",
    items: [
      "站点可公开访问，无需强制登录、无需下载客户端即可使用核心功能",
      "属于 AI 工具、效率工具、设计素材、开发资源、学习资料等可被复用的资源",
      "站点内容完整、可正常打开，首页无大面积为空或明显未完成状态",
      "有明确的一句话定位，能说清「它替用户解决什么问题」",
    ],
  },
  {
    icon: Ban,
    title: "不收什么",
    items: [
      "纯广告页、导航套壳站、内容与已收录站点高度重复的镜像站",
      "需要付费才能看到全部内容、且无试用或说明的站点",
      "含诱导下载、强制注册、捆绑安装、涉黄涉赌涉诈的站点",
      "无法访问、长期挂维护页、或域名即将到期的站点",
    ],
  },
  {
    icon: Clock3,
    title: "审核时限",
    items: [
      "提交后 1 个工作日内完成初审（人工核对可访问性与内容质量）",
      // 付费收录属于收费口径，商业化关闭时不对外声明
      ...(COMMERCE_ENABLED
        ? ["需要付费收录的站点，在收到款项并核对订单号后进入审核队列"]
        : []),
      "审核结果会通过提交时填写的联系方式回复；未通过会给出原因",
      `收录上线后有效期 ${LISTING_DAYS} 天，到期前 ${EXPIRING_WINDOW_DAYS} 天会提醒续期`,
    ],
  },
  {
    icon: ReceiptText,
    title: "费用与收款",
    items: [
      "当前为人工收款：提交后生成订单号，按页面金额转账并备注订单号",
      "到账由管理员人工核对，核对通过后订单状态变为「已支付 / 待审核」",
      "我们不接第三方支付网关，也不保存你的支付凭证，转账记录请自行留存",
    ],
  },
  {
    icon: RotateCcw,
    title: "退款口径",
    items: [
      "审核未通过：全额退回，按原路径退回，一般 3 个工作日内处理",
      "审核通过并上线后：不支持退款，但可在到期前申请一次免费延期",
      "因本站原因导致站点无法正常展示：按剩余天数比例退回",
      "重复付款：多付部分全额退回，需提供两笔订单号",
    ],
  },
];

export default function SubmitRulesPage() {
  // 商业化关闭时整段摘掉"费用与收款"，避免页面里出现转账、订单号这类经营口径
  const sections = COMMERCE_ENABLED
    ? SECTIONS
    : SECTIONS.filter((section) => section.title !== "费用与收款");

  return (
    <div className="pt-4">
      <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-card p-5 card-shadow sm:p-7">
        <div className="brand-hairline absolute inset-x-0 top-0 h-[3px] opacity-90" />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">收录规则</h1>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {COMMERCE_ENABLED
            ? "这份规则同时约束投稿人和审核人：写清楚能收什么、多久审、怎么收费、什么时候退，比事后解释省事。"
            : "这份规则同时约束投稿人和审核人：写清楚能收什么、不收什么、多久审、未通过怎么反馈。"}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link
            href="/submit"
            className="inline-flex items-center gap-1.5 rounded-full gradient-brand px-4 py-2 text-xs text-white shadow-[0_10px_22px_-12px_rgba(241,64,75,0.7)]"
          >
            <Send className="size-3.5" />
            去提交收录
          </Link>
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-xs text-muted-foreground transition hover:text-brand"
          >
            了解本站
          </Link>
        </div>
      </section>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {sections.map((section) => (
          <section key={section.title} className="rounded-2xl border border-border/70 bg-card p-4 card-shadow sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl gradient-brand-soft text-brand ring-1 ring-brand/10">
                <section.icon className="size-4" />
              </span>
              <h2 className="text-sm font-semibold text-foreground">{section.title}</h2>
            </div>
            <ul className="mt-3 space-y-2">
              {section.items.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
                  <span className="mt-1 size-1 shrink-0 rounded-full bg-brand/70" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-4 rounded-xl bg-muted/40 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
        规则调整会直接体现在本页，历史订单按下单时的规则执行。对审核结果有疑问，可在「我的投稿」里查看状态流转记录，
        或通过提交时留下的联系方式联系我们。
      </p>
    </div>
  );
}
