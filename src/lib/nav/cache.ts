import { getHomeSiteSet, getNavShell } from "@/lib/nav/repo";
import type { NavShell, NavSiteSet } from "@/lib/nav/types";

/**
 * 进程内缓存（导航数据变更不频繁）：
 * - 壳 60s：区块骨架 + 计数，布局层每个请求都要用；
 * - 首页 60s：首屏 6×8 + 热门位，避免每次渲染都查一次站点表。
 * 导入 / 后台改数据后调用 invalidateSnapshot() 立即失效。
 */
const TTL_MS = 60_000;

let shellCache: { data: NavShell; at: number } | null = null;
let homeCache: { data: NavSiteSet; at: number } | null = null;

export async function getShellCached(): Promise<NavShell> {
  const now = Date.now();
  if (shellCache && now - shellCache.at < TTL_MS) return shellCache.data;
  const data = await getNavShell();
  shellCache = { data, at: now };
  // 壳变了，基于旧壳算出的首页首屏也作废
  homeCache = null;
  return data;
}

export async function getHomeSitesCached(shell: NavShell): Promise<NavSiteSet> {
  const now = Date.now();
  if (homeCache && now - homeCache.at < TTL_MS) return homeCache.data;
  const data = await getHomeSiteSet(shell.blocks, shell.hotSiteIds);
  homeCache = { data, at: now };
  return data;
}

/** 导入 / 后台改数据后调用，强制下次请求重新取快照。 */
export function invalidateSnapshot() {
  shellCache = null;
  homeCache = null;
}
