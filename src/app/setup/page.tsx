import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { SetupWizard } from "@/components/setup-wizard";

export const metadata: Metadata = {
  title: "初始化向导",
  robots: { index: false, follow: false },
};

/**
 * 首次部署初始化向导（T3-5）：
 * - setup.done=0 → 渲染向导（middleware 已把全站请求引到这里）；
 * - setup.done=1 → 双保险：即使直接敲 URL 也只看到「已完成」面板，无法覆盖配置。
 */
export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const settings = await getSettings();
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const expectedToken = process.env.NAV_SETUP_TOKEN?.trim() ?? "";

  // middleware 已经拦过一轮；页面再校验一次，避免直接命中渲染链路时漏掉
  if (expectedToken && token !== expectedToken) {
    return (
      <main className="mx-auto flex min-h-screen max-w-[640px] flex-col justify-center px-4 py-10">
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-foreground shadow-sm">
          初始化向导未授权：请使用带 token 的地址访问。
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-[640px] flex-col justify-center px-4 py-10">
      <div className="rounded-xl border border-border bg-card p-6 shadow-[0_1px_3px_rgba(20,20,30,0.05)] sm:p-8">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {settings.brandUpper}
        </p>
        <h1 className="mt-1 text-xl font-semibold text-foreground">站点初始化向导</h1>

        {settings.setupDone ? (
          <p className="mt-6 text-xs leading-6 text-muted-foreground">
            本站点已完成初始化，向导已关闭。如需修改品牌 / 付费配置，请使用管理员账号进入
            「后台 → 站点设置」；如需重置授权域名等高级配置，请直接更新数据库
            <code className="mx-1 rounded bg-muted px-1 py-0.5">nav_setting</code>
            表（键：<code className="rounded bg-muted px-1 py-0.5">setup.done</code>）。
          </p>
        ) : (
          <SetupWizard
            setupToken={token}
            defaults={{
              brandName: settings.brandName,
              brandTitle: settings.brandTitle,
              brandDescription: settings.brandDescription,
              themePrimary: settings.themePrimary,
              paymentAmount: String(settings.paymentAmount),
            }}
          />
        )}
      </div>
    </main>
  );
}
