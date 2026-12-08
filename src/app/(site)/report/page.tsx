import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "内容举报",
};

const CATEGORIES = [
  "违法信息（涉政有害、暴恐、毒品等）",
  "侵权内容（盗版、冒用品牌、抄袭）",
  "欺诈钓鱼（虚假宣传、仿冒站点、恶意跳转）",
  "低俗色情或不良内容",
  "站点失效或内容与收录描述严重不符",
];

/** 内容举报入口（清单 §5）：说明受理范围 + 引导到投稿页联系运营方。 */
export default async function ReportPage() {
  const settings = await getSettings();

  return (
    <main className="mx-auto max-w-[720px] px-4 py-10">
      <h1 className="text-xl font-semibold text-foreground">内容举报</h1>
      <p className="mt-2 text-xs leading-6 text-muted-foreground">
        我们致力于维护 {settings.brandName} 的收录质量与访问安全。如果你发现本站收录的站点
        或用户发布的内容存在以下问题，欢迎向我们举报，我们会在 3 个工作日内核实处理。
      </p>

      <h2 className="mt-6 text-sm font-medium text-foreground">受理范围</h2>
      <ul className="mt-2 space-y-1.5">
        {CATEGORIES.map((item) => (
          <li key={item} className="flex items-start gap-2 text-xs leading-6 text-muted-foreground">
            <span className="mt-2.5 size-1 shrink-0 rounded-full bg-muted-foreground/60" />
            {item}
          </li>
        ))}
      </ul>

      <h2 className="mt-6 text-sm font-medium text-foreground">举报方式</h2>
      <p className="mt-2 text-xs leading-6 text-muted-foreground">
        请通过「关于我们」页面提供的联系方式联系运营方，注明被举报的站点链接或内容位置、
        问题类型与必要证据（截图 / 页面地址）。涉及账号权益的举报请使用注册账号提交。
      </p>

      <div className="mt-8 flex gap-3">
        <Link
          href="/about"
          className="rounded-full gradient-brand px-4 py-1.5 text-xs text-white"
        >
          前往「关于我们」
        </Link>
        <Link
          href="/"
          className="rounded-full border border-border px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}
