import type { Metadata } from "next";
import { NavSitesProvider } from "@/lib/nav/context";
import { getHomeSitesCached, getShellCached } from "@/lib/nav/cache";
import { getSettings } from "@/lib/settings";
import { HomeView } from "./home-view";

/** 首页需要显式 canonical：根布局不能统一设，否则会盖到所有子页 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: settings.brandTitle,
    description: settings.brandDescription,
    alternates: { canonical: "/" },
  };
}

/**
 * T2-1：首页服务端只取首屏 6 区块 × 8 条 + 热门位，
 * 其余区块标题照常渲染，卡片等用户点「展开全部」再走 /api/nav/blocks。
 */
export default async function HomePage() {
  const shell = await getShellCached();
  const sites = await getHomeSitesCached(shell);

  return (
    <NavSitesProvider data={sites}>
      <HomeView />
    </NavSitesProvider>
  );
}
