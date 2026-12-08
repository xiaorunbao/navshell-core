/**
 * 次级导航「热门网址」排序：对齐原型的 发布 / 更新 / 浏览 / 点赞 四个筛选项。
 * 只做纯排序，不掺过滤，方便单测。
 */
import type { NavSite } from "@/lib/nav/types";

export type HotSortMode = "created" | "updated" | "views" | "likes";

export const HOT_SORT_MODES: { id: HotSortMode; label: string }[] = [
  { id: "created", label: "发布" },
  { id: "updated", label: "更新" },
  { id: "views", label: "浏览" },
  { id: "likes", label: "点赞" },
];

/** 数字型字段（views / likes）是字符串，转不动就当 0，避免 NaN 打乱排序。 */
function toNumber(value: string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** 时间型字段可能为 null：缺失一律排到最后，而不是排最前。 */
function toTime(value: string | null | undefined): number {
  if (!value) return -1;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : -1;
}

export function sortHotSites(sites: NavSite[], mode: HotSortMode): NavSite[] {
  const by = {
    created: (site: NavSite) => toTime(site.firstSeenAt),
    updated: (site: NavSite) => toTime(site.lastSeenAt),
    views: (site: NavSite) => toNumber(site.views),
    likes: (site: NavSite) => toNumber(site.likes),
  }[mode];

  // 复制一份再排：调用方拿到的 hotSiteIds 是共享数据，不能就地改序
  return [...sites].sort((a, b) => by(b) - by(a));
}
