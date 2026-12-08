import type { Metadata } from "next";
import { NavSitesProvider } from "@/lib/nav/context";
import { getShellCached } from "@/lib/nav/cache";
import { getSecondarySiteSet } from "@/lib/nav/repo";
import { getSettings } from "@/lib/settings";
import { SecondaryView } from "./secondary-view";

/** 该页原来直接继承首页标题，和 h1 对不上；补独立标题与描述 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: `按场景整理的极简入口｜${settings.brandName}`,
    description: "把常用工具按场景收成几组：写作、设计、开发、效率，一屏直达，不用层层翻分类。",
    alternates: { canonical: "/secondary" },
  };
}

/** T2-1：次级页只带面板内首屏站点，面板长尾与全站数据不进首屏 payload。 */
export default async function SecondaryPage() {
  const shell = await getShellCached();
  const sites = await getSecondarySiteSet(shell.panels);

  return (
    <NavSitesProvider data={sites}>
      <SecondaryView />
    </NavSitesProvider>
  );
}
