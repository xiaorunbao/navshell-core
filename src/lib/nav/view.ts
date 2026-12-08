import type {
  NavBlock,
  NavBlockMemberRow,
  NavBlockRow,
  NavBlockTabRow,
  NavPanel,
  NavSite,
  NavSiteRow,
  NavSiteSet,
  NavSidebarItem,
  NavTagRow,
} from "@/lib/nav/types";
import { hostOf } from "@/lib/nav/url";

/** 旧首页 9 个区块的固定顺序，保证种子内容仍排在 AI 分类之前展示。 */
const LEGACY_BLOCK_ORDER = [
  "recommend",
  "cloud",
  "community",
  "books",
  "apps",
  "demo",
  "tools",
  "assets",
  "ued",
];

/** 计数展示：1000 以上转 K，10000 以上转 W，与旧数据里的 "2.1K" 文案一致。 */
export function formatCount(value: number): string {
  if (!value || value < 0) return "0";
  if (value >= 10_000) return `${(value / 10_000).toFixed(1).replace(/\.0$/, "")}W`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(value);
}

/**
 * 热度口径（T1-3 单一实现，页面与榜单都从这里取，不许各写一套）：
 * - live      ：有埋点数据 → 近 7 日 visit 次数 + 收藏数 × 3
 * - recommend ：无埋点数据 → isHot 优先、sort 升序的「推荐序」，不参与热度排名
 * 判定水位只看真实计数列：全部站点计数为 0 就说明埋点还没跑起来，不能对外宣称「热度榜」。
 */
export type HeatMode = "live" | "recommend";

export const HEAT_FORMULA = {
  /** 埋点窗口：近 7 日 */
  visitWindowDays: 7,
  /** 收藏权重：收藏一个顶三次点击 */
  favWeight: 3,
} as const;

/**
 * 进入「热度榜」的最低覆盖度：近 7 日有访客的站点数 ≥ 5。
 * 一条真实站点计数会带偏全站判断，所以看的是「有访客站点的覆盖面」而不是 views 列；
 * 阈值定 5（产品决策，2026-11-26）：低于 5 个站点撑不起 TOP N，榜单可读性会崩。
 */
export const HEAT_MIN_RANKED_SITES = 5;

/** 展示用计数文本 → 数字（K/W 后缀与 UI 口径一致）。 */
function rawCount(value: string | number): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const text = String(value ?? "").trim().toUpperCase();
  if (!text) return 0;
  const num = Number.parseFloat(text.replace(/[,，\s]/g, ""));
  if (Number.isNaN(num)) return 0;
  if (text.endsWith("W")) return Math.round(num * 10000);
  if (text.endsWith("K")) return Math.round(num * 1000);
  return Math.round(num);
}

/** 快照级别的降级判定：服务端没给 heatMode 时才用（有任一站点计数 > 0 视为有数据）。 */
export function resolveHeatMode(sites: { views: string | number }[]): HeatMode {
  return sites.some((site) => rawCount(site.views) > 0) ? "live" : "recommend";
}

/** 单站点热度分：live 用 visit(7d)+fav*3；recommend 一律返回 0（排序交给推荐序）。 */
export function heatScore(
  site: { views: string | number; favCount?: number },
  mode: HeatMode,
  visits7d = 0
): number {
  if (mode !== "live") return 0;
  return Number(visits7d || 0) + Number(site.favCount ?? 0) * HEAT_FORMULA.favWeight;
}

/** 榜单周期对应的文案：口径不同，说法必须不同，避免「无数据却排行」。 */
export function heatCopy(mode: HeatMode, periodLabel: string) {
  return mode === "live"
    ? { title: `热度${periodLabel}`, hint: "按近 7 日点击与收藏综合排序" }
    : { title: "推荐榜", hint: "暂无埋点数据，按编辑推荐顺序展示，不做热度排名" };
}

/** mysql2 的 datetime 会返回 Date 对象，统一收敛成 ISO 字符串，避免 RSC 序列化与展示层类型漂移。 */
function toIsoOrNull(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** DB 站点行 + 标签聚合 -> 客户端沿用的 NavSite 结构。 */
export function toNavSite(row: NavSiteRow, tagsBySite: Map<string, { tags: string[]; subs: string[] }>): NavSite {
  const tags = tagsBySite.get(row.id);
  return {
    id: row.id,
    // id 是稳定身份（收藏 / 埋点用），slug 才是详情页路由片段
    slug: row.slug,
    name: row.name,
    url: row.url,
    desc: row.description ?? "",
    // 采集数据没有图标字段，统一用 favicon 服务兜底；后续后台可覆盖
    icon: row.icon || `https://favicon.im/${hostOf(row.url)}`,
    tags: tags?.tags ?? [],
    subs: tags?.subs ?? [],
    views: formatCount(row.views),
    likes: formatCount(row.likes),
    firstSeenAt: toIsoOrNull(row.firstSeenAt),
    lastSeenAt: toIsoOrNull(row.lastSeenAt),
    commentCount: row.commentCount ?? 0,
  };
}

/** 把 kind 维度的标签拆成 tags（keyword/category）与 subs（sub）两路，兼容旧过滤逻辑。 */
function groupTags(rows: NavTagRow[]) {
  const map = new Map<string, { tags: string[]; subs: string[] }>();
  for (const row of rows) {
    const entry = map.get(row.siteId) ?? { tags: [], subs: [] };
    if (row.kind === "sub") entry.subs.push(row.name);
    else entry.tags.push(row.name);
    map.set(row.siteId, entry);
  }
  return map;
}

function sortHomeBlocks(a: NavBlock, b: NavBlock) {
  const ai = LEGACY_BLOCK_ORDER.indexOf(a.id);
  const bi = LEGACY_BLOCK_ORDER.indexOf(b.id);
  if (ai === -1 && bi === -1) return 0;
  if (ai === -1) return 1;
  if (bi === -1) return -1;
  return ai - bi;
}

function blockTabs(blockId: string, tabs: NavBlockTabRow[]) {
  return tabs
    .filter((t) => t.blockId === blockId)
    .map((t) => ({ id: t.tabKey, label: t.label }));
}

/** 组装首页区块、次级面板、侧边导航（siteIds 为完整列表，壳在落库前自行截断）。 */export function buildBlocks(
  blockRows: NavBlockRow[],
  memberRows: NavBlockMemberRow[],
  tabRows: NavBlockTabRow[]
): { blocks: NavBlock[]; panels: NavPanel[]; sidebarItems: NavSidebarItem[] } {
  const membersByBlock = new Map<string, string[]>();
  for (const row of memberRows) {
    const list = membersByBlock.get(row.blockId) ?? [];
    list.push(row.siteId);
    membersByBlock.set(row.blockId, list);
  }

  const homeRows = blockRows.filter((b) => b.surface === "home");
  const blocks: NavBlock[] = homeRows
    .map((row) => {
      const ids = membersByBlock.get(row.id) ?? [];
      return {
        id: row.blockKey,
        title: row.title,
        icon: row.icon ?? "Sparkles",
        subs: blockTabs(row.id, tabRows),
        siteIds: ids,
        siteCount: ids.length,
        layout: (row.layout as NavBlock["layout"]) ?? "site",
      };
    })
    .sort(sortHomeBlocks);

  const panels: NavPanel[] = blockRows
    .filter((b) => b.surface === "secondary")
    .map((row) => {
      const ids = membersByBlock.get(row.id) ?? [];
      return {
        id: row.blockKey,
        title: row.title,
        icon: row.icon ?? "LayoutGrid",
        tabs: blockTabs(row.id, tabRows),
        siteIds: ids,
        siteCount: ids.length,
      };
    });

  // 侧边导航由**全部**首页区块生成：旧白名单只剩 4 条，AI 分类全被挡在导航外。
  const sidebarItems: NavSidebarItem[] = blocks.map((block) => ({
    id: block.id,
    name: block.title,
    icon: block.icon,
    children: block.subs.map((s) => s.label),
  }));

  return { blocks, panels, sidebarItems };
}

/**
 * 首页卡片去重（2026-11-27）：库里 AI 分类是粗标注，同一批 106 个站点被同时挂在
 * ai-agent / ai-image / ai-office / ai-detect 等区块，原样下发会满屏重复卡。
 * - 先给热门榜单预留 id（榜单是跨分类的，不再在分类区块重复出现）
 * - 再让各区块轮转取卡（第 1 名 → 第 2 名…），单块上限 12（正好首屏，长尾走 /blocks 分页）
 * 返回新的区块数组，不改入参。
 */
export function claimHomeBlockSites(blocks: NavBlock[], reservedIds: string[] = []): NavBlock[] {
  const CARDS_PER_BLOCK = 12;
  const claimed = new Set(reservedIds);
  const siteBlocks = blocks.filter((block) => block.layout === "site");
  const pickedByBlock = new Map<string, string[]>();
  for (const block of siteBlocks) pickedByBlock.set(block.id, []);

  /**
   * 轮转取卡：每个区块先拿自己的第 1 名，再统一拿第 2 名……
   * 这样每块首屏都是「自己列表里最靠前且没被别人拿走的」，不会被某个宽区块把好条目一次抢光。
   */
  const cursors = new Map<string, number>(siteBlocks.map((block) => [block.id, 0]));
  for (let round = 0; round < CARDS_PER_BLOCK; round += 1) {
    for (const block of siteBlocks) {
      const picked = pickedByBlock.get(block.id)!;
      if (picked.length >= CARDS_PER_BLOCK) continue;
      let cursor = cursors.get(block.id)!;
      let nextId: string | null = null;
      while (cursor < block.siteIds.length) {
        const id = block.siteIds[cursor];
        cursor += 1;
        if (!claimed.has(id)) {
          nextId = id;
          break;
        }
      }
      cursors.set(block.id, cursor);
      if (!nextId) continue;
      claimed.add(nextId);
      picked.push(nextId);
    }
  }

  // 保持原展示顺序，只替换 siteIds / siteCount
  return blocks.map((block) => {
    if (block.layout !== "site") return block;
    const picked = pickedByBlock.get(block.id) ?? [];
    return { ...block, siteIds: picked, siteCount: picked.length };
  });
}

/**
 * 按关键词给区块成员排序（2026-11-27）：
 * 库里 17 个 AI 细分区块共用同一批 106 个站点，且成员表顺序和分类无关（ai-agent 前几条是写作工具）。
 * 这里用「站点名 + 简介 + 标签」对该区块的关键词打分，命中多的排前面；没命中的保持原顺序兜底。
 * 只用于首页首屏取卡，不改库内归属。
 */
export function orderBlockSitesByKeywords(
  blocks: NavBlock[],
  siteText: Map<string, string>,
  dictionary: Record<string, string[]>,
  excludes: Record<string, string[]> = {}
): NavBlock[] {
  return blocks.map((block) => {
    const keywords = dictionary[block.id];
    if (!keywords?.length || block.layout !== "site") return block;

    const banned = excludes[block.id] ?? [];
    const scored = block.siteIds.map((id, order) => {
      const text = siteText.get(id) ?? "";
      let score = 0;
      for (const keyword of keywords) {
        if (text.includes(keyword)) score += 1;
      }
      // 明显属于别类的词做扣分：名字/简介里带「写作、论文、视频」的站点不该排到智能体首屏
      for (const keyword of banned) {
        if (text.includes(keyword)) score -= 3;
      }
      return { id, score, order };
    });
    // 命中数降序，同分保持原顺序
    scored.sort((a, b) => b.score - a.score || a.order - b.order);
    return { ...block, siteIds: scored.map((item) => item.id) };
  });
}
/** DB 站点行 + 标签行 -> 页面级站点集合（sites 与 siteById 由同一份数据派生，只序列化一次）。 */
export function buildSiteSet(siteRows: NavSiteRow[], tagRows: NavTagRow[]): NavSiteSet {
  const sites = siteRows.map((row) => toNavSite(row, groupTags(tagRows)));
  return { sites };
}

