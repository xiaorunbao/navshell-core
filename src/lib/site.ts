import type { NavBlock, NavSite } from "@/lib/nav/types";

/** 解析 "2.2K" / "646" / "1.2W" / "0" 这类展示计数为数值，便于排序比较。 */
export function parseCount(value?: string): number {
  if (!value) return 0;
  const v = value.trim().toUpperCase().replace(/[,，\s]/g, "");
  if (!v || v === "0") return 0;
  const num = parseFloat(v);
  if (Number.isNaN(num)) return 0;
  if (v.endsWith("K")) return num * 1_000;
  if (v.endsWith("W")) return num * 10_000;
  return num;
}

export type SiteMeta = {
  /** 收录时间，YYYY-MM-DD；库内 firstSeenAt 为空时返回 null */
  publishedAt: string | null;
  /** 最近更新时间，YYYY-MM-DD；库内 lastSeenAt 为空时返回 null */
  updatedAt: string | null;
  /** 评论数：取库内真实计数 */
  commentCount: number;
};

/** datetime -> YYYY-MM-DD；空值/非法值统一返回 null，由展示层降级为「—」。 */
function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * 站点元信息：只读库内真实字段（firstSeenAt / lastSeenAt / 评论计数）。
 * 历史上这些字段由 id 哈希派生，属伪造数据，已移除——宁可不显示，也不编造。
 */
export function getSiteMeta(site: NavSite): SiteMeta {
  return {
    publishedAt: formatDate(site.firstSeenAt),
    updatedAt: formatDate(site.lastSeenAt),
    commentCount: site.commentCount ?? 0,
  };
}

/** 把日期格式化为「x 天前 / x 个月前更新」这类相对文案；无有效日期时显示「—」。 */
export function formatRelative(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const time = new Date(dateStr).getTime();
  if (Number.isNaN(time)) return "—";
  const diff = Date.now() - time;
  const day = Math.floor(diff / 86_400_000);
  if (day < 1) return "今天更新";
  if (day < 30) return `${day} 天前更新`;
  const month = Math.floor(day / 30);
  if (month < 12) return `${month} 个月前更新`;
  return `${Math.floor(month / 12)} 年前更新`;
}

/** 评论时间：刚刚 / x 分钟前 / x 小时前 / x 天前，超 30 天回退日期。 */
export function formatCommentTime(iso?: string | null): string {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const diff = Date.now() - time;
  if (diff < 60_000) return "刚刚";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Date(iso).toLocaleDateString("zh-CN");
}

/** 出站链接统一走 /go 中转，便于后续统计点击量与统一风控出口。 */
export function goHref(url: string): string {
  return `/go?url=${encodeURIComponent(url)}`;
}

/** 详情页路径前缀（集中于此，避免调用方各自手写模板拼出坏链）。 */
const SITE_DETAIL_PREFIX = "/sites/";

/**
 * 站点详情页 URL 的唯一生成入口。
 * 一律用 slug（与 nav_site.slug 一致），不能用 id：872/874 条站点的 id 与 slug 不一致。
 * 不再拼 `.html` 后缀：canonical / sitemap / 站内链接必须是同一个无后缀地址，
 * 旧 `.html` 链接由 middleware 301 过来，避免同一内容出现多份 URL。
 */
export function sitePath(slug: string): string {
  return `${SITE_DETAIL_PREFIX}${encodeURIComponent(slug)}`;
}

/** 全站标签聚合（合并关键词标签与子分类标签），按出现次数降序。 */
export function allTags(sites: NavSite[]): { tag: string; count: number }[] {
  const map = new Map<string, number>();
  for (const site of sites) {
    for (const tag of [...site.tags, ...site.subs]) {
      map.set(tag, (map.get(tag) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh"));
}

export type TagGroup = {
  title: string;
  icon: string;
  tags: { tag: string; count: number }[];
};

/** 按所属分类把标签分组，供标签云墙按主题渲染。 */
export function tagGroups(blocks: NavBlock[], siteById: Record<string, NavSite>): TagGroup[] {
  return blocks
    .map((block) => {
      const map = new Map<string, number>();
      for (const id of block.siteIds) {
        const site = siteById[id];
        if (!site) continue;
        for (const tag of [...site.tags, ...site.subs]) {
          map.set(tag, (map.get(tag) ?? 0) + 1);
        }
      }
      return {
        title: block.title,
        icon: block.icon,
        tags: [...map.entries()]
          .map(([tag, count]) => ({ tag, count }))
          .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh")),
      };
    })
    .filter((group) => group.tags.length > 0);
}

export type RankMetric =
  | "published"
  | "updated"
  | "views"
  | "likes"
  | "favorites"
  | "comments";

function rankWeight(site: NavSite, metric: RankMetric): number {
  const meta = getSiteMeta(site);
  switch (metric) {
    case "published":
      // 无真实收录时间不参与排序加权，按 0 处理，避免 new Date(null) 落成 1970
      return meta.publishedAt ? new Date(meta.publishedAt).getTime() : 0;
    case "updated":
      return meta.updatedAt ? new Date(meta.updatedAt).getTime() : 0;
    case "likes":
      return parseCount(site.likes);
    // 演示数据未单独落「被收藏总数」，暂与点赞同源；接入真实库后替换为收藏数字段。
    case "favorites":
      return parseCount(site.likes);
    case "comments":
      return meta.commentCount;
    case "views":
    default:
      return parseCount(site.views);
  }
}

/** 按指定指标对站点排序（降序）；日期类指标越新权重越高。 */
export function rankSites(metric: RankMetric, pool: NavSite[]): NavSite[] {
  return [...pool].sort((a, b) => rankWeight(b, metric) - rankWeight(a, metric));
}
