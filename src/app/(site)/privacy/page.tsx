import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "隐私政策",
};

const SECTIONS = [
  {
    title: "一、我们收集的信息",
    body: "在你使用本站时，我们会收集：你主动提供的账号资料（用户名、邮箱、头像等）、登录与操作日志（登录 IP、时间、设备信息）、以及浏览行为产生的匿名统计数据（页面点击、访问来源）。这些数据仅用于账号体系运转、站点收录质量评估与本站运营改进。",
  },
  {
    title: "二、信息的使用方式",
    body: "我们不会向任何第三方出售你的个人信息。数据仅在以下场景被使用：身份验证与会话保持、评论与投稿的展示与审核、滥用行为的识别与处置、以及法律要求时配合监管机构的合规义务。",
  },
  {
    title: "三、Cookies 与会话存储",
    body: "本站通过 Cookie 维持登录态与站点偏好（如折叠面板状态、暗色模式）。你可以在浏览器设置中清除 Cookie，清除后需要重新登录，其余浏览功能不受影响。",
  },
  {
    title: "四、数据留存与删除",
    body: "账号数据在你保留账号期间持续留存。你可以注销账号或申请删除个人数据，我们会在 15 个工作日内完成处理；法律法规要求留存的日志记录除外。",
  },
  {
    title: "五、未成年人保护",
    body: "本站面向一般用户，若你是未满 14 周岁的未成年人，请在监护人陪同下使用本站并征得监护人同意后再注册账号。",
  },
  {
    title: "六、政策更新",
    body: "本政策如有重大变更，我们会在站点显著位置公告。继续使用本站即视为你接受更新后的政策。",
  },
];

/** 隐私政策页（清单 §5）：静态内容，随 (site) ISR 缓存。 */
export default async function PrivacyPage() {
  const settings = await getSettings();
  const updated = "2026 年 11 月";

  return (
    <main className="mx-auto max-w-[720px] px-4 py-10">
      <h1 className="text-xl font-semibold text-foreground">隐私政策</h1>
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
