import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

/** 原来 title 只有「用户协议」4 个字，既不带品牌也不含用途，这里补全 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: `用户协议｜${settings.brandName}`,
    description: `使用 ${settings.brandName} 前请阅读：服务范围、账号规范、内容与投稿规则、免责声明与协议变更方式。`,
    alternates: { canonical: "/terms" },
  };
}

const SECTIONS = [
  {
    title: "一、服务说明",
    body: "本站为网址导航与站点收录服务，向用户提供站点浏览、评论、收藏、投稿收录等功能。使用本站即表示你已阅读并同意本协议的全部条款。",
  },
  {
    title: "二、账号规范",
    body: "你应使用合法合规的方式注册与使用账号，不得转让、出借账号，不得利用账号从事刷量、灌水、冒充他人等行为。违规账号将被限制功能或封禁。",
  },
  {
    title: "三、内容规范",
    body: "你发布的评论与投稿不得包含：违反法律法规的内容、侵犯他人知识产权的内容、虚假或夸大宣传、恶意攻击或低俗内容。收录站点应与申报内容相符，不得包含恶意代码或欺诈跳转。",
  },
  {
    title: "四、投稿与收录",
    body: "投稿站点经运营方审核通过后上线。运营方有权基于站点质量、安全性与分类适配度决定是否收录；已收录站点如出现内容变更导致不再符合收录标准，运营方可将其下架并通知站长。",
  },
  {
    title: "五、服务的变更与中止",
    body: "因系统维护、升级或不可抗力导致服务暂停，本站将尽力提前公告。运营方保留调整服务内容与功能范围的权利。",
  },
  {
    title: "六、免责声明",
    body: "本站展示的第三方站点内容由对应站长独立负责，本站对第三方站点的信息真实性、合法性与可用性不作担保。你访问第三方站点产生的风险由你自行承担。",
  },
  {
    title: "七、协议的生效与变更",
    body: "本协议自你首次使用本站时生效。协议更新后本站将在显著位置公告，继续使用即视为接受变更。",
  },
];

/** 用户协议页（清单 §5）：静态内容，随 (site) ISR 缓存。 */
export default async function TermsPage() {
  const settings = await getSettings();
  const updated = "2026 年 11 月";

  return (
    <main className="mx-auto max-w-[720px] px-4 py-10">
      <h1 className="text-xl font-semibold text-foreground">用户协议</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        {settings.brandName} · 最近更新：{updated}
      </p>
      <div className="mt-6 space-y-5">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-sm font-medium text-foreground">{section.title}</h2>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
