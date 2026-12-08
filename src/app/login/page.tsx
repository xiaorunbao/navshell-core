import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginView } from "@/components/login-view";
import { DEMO_ACCOUNT, DEMO_PASSWORD, safeRedirectPath } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getNavShell } from "@/lib/nav/repo";
import { withBrandName } from "@/lib/settings-shared";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("登录", settings),
    description: `登录 ${settings.brandName}，收藏并同步你的导航站点。`,
  };
}

type LoginSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

async function LoginContent({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const params = await searchParams;
  const rawRedirect = params.redirect_to;
  const redirectTo = safeRedirectPath(
    typeof rawRedirect === "string" ? rawRedirect : null
  );
  // 公网默认不展示演示账号；同时不再把演示密码塞进客户端 RSC，避免从页面数据里捞到默认口令
  const showDemo = process.env.NAV_SHOW_DEMO === "true";

  // 登录页左侧的战报数字跟首页同源，避免写死 104/9 这类旧口径。
  let total = 0;
  let blockCount = 0;
  try {
    const shell = await getNavShell();
    total = shell.total;
    blockCount = shell.blocks.length;
  } catch {
    // 数据库不可用时只影响展示数字，不阻塞登录表单
  }

  return (
    <LoginView
      demoAccount={showDemo ? DEMO_ACCOUNT : ""}
      demoPassword={showDemo ? DEMO_PASSWORD : ""}
      redirectTo={redirectTo}
      total={total}
      blockCount={blockCount}
      showDemo={showDemo}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[#2a0566]" />}
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
