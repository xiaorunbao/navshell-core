"use client";

import { createContext, useContext, useMemo } from "react";
import type { NavShell, NavSite, NavSiteSet } from "@/lib/nav/types";

/** 壳：布局层下发，所有页面共用（区块骨架 / 面板 / 侧边导航 / 热门 id / 总数 / 热度口径）。 */
const NavShellContext = createContext<NavShell | null>(null);

/** 页面级站点：只包含当前页面首屏或详情需要的站点，不再全站下发。 */
const NavSitesContext = createContext<NavSiteSet | null>(null);

const EMPTY: NavSiteSet = { sites: [] };

export function NavShellProvider({ shell, children }: { shell: NavShell; children: React.ReactNode }) {
  return <NavShellContext.Provider value={shell}>{children}</NavShellContext.Provider>;
}

export function NavSitesProvider({ data, children }: { data: NavSiteSet; children: React.ReactNode }) {
  return <NavSitesContext.Provider value={data}>{children}</NavSitesContext.Provider>;
}

export function useShell(): NavShell {
  const shell = useContext(NavShellContext);
  if (!shell) throw new Error("useShell 必须在 NavShellProvider 内使用");
  return shell;
}

/** siteById 在客户端派生，避免服务端把同一份站点数据序列化两遍。 */
export function useSites(): { sites: NavSite[]; siteById: Record<string, NavSite> } {
  const data = useContext(NavSitesContext) ?? EMPTY;
  return useMemo(() => {
    const siteById: Record<string, NavSite> = {};
    for (const site of data.sites) siteById[site.id] = site;
    return { sites: data.sites, siteById };
  }, [data]);
}

/** 兼容旧读法：壳 + 页面站点合并，组件里 `const { blocks, siteById } = useNavData()` 依然成立。 */
export function useNavData(): NavShell & { sites: NavSite[]; siteById: Record<string, NavSite> } {
  const shell = useShell();
  const sites = useSites();
  return { ...shell, ...sites };
}

/** 常用片段：站点索引 / 首页区块 / 次级面板 / 侧边导航 / 热门 id。 */
export function useSiteById() {
  return useSites().siteById;
}

export function useNavBlocks() {
  return useShell().blocks;
}
