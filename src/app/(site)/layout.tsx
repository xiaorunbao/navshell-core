import { Shell } from "@/components/shell";
import { NavShellProvider } from "@/lib/nav/context";
import { getShellCached } from "@/lib/nav/cache";

/** 数据内容页统一走 ISR：5 分钟再验证一次，避免首屏静态页把库内数据冻在构建时刻。 */
export const revalidate = 300;

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  // T2-1：布局层只发导航壳（区块骨架 + 索引 + 计数），站点数组由各页面按需自取
  const shell = await getShellCached();

  return (
    <NavShellProvider shell={shell}>
      <Shell>{children}</Shell>
    </NavShellProvider>
  );
}
