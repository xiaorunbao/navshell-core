import type { RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";
import { urlKeyOf } from "@/lib/nav/url";
import {
  buildBlocks,
  buildSiteSet,
  claimHomeBlockSites,
  formatCount,
  orderBlockSitesByKeywords,
  toNavSite,
  HEAT_FORMULA,
  HEAT_MIN_RANKED_SITES,
  type HeatMode,
} from "@/lib/nav/view";
import type {
  NavAd,
  NavArticle,
  NavArticleDetail,
  NavBlock,
  NavBlockMemberRow,
  NavBlockRow,
  NavBlockTabRow,
  NavBook,
  NavBookDetail,
  NavPanel,
  NavSite,
  NavSiteRow,
  NavSiteSet,
  NavShell,
  NavSidebarItem,
  NavTagRow,
} from "@/lib/nav/types";

const SITE_COLUMNS =
  "`id`,`slug`,`name`,`url`,`description`,`icon`,`views`,`likes`,`isHot`,`sort`,`firstSeenAt`,`lastSeenAt`";

/**
 * 区块排除词：同一批 AI 站点简介里常把「写作 / 图片 / 视频」混着写，
 * 只靠正向关键词会把写作工具排进「AI智能体」首屏，这里对明显异类做扣分。
 */
const WRITING_WORDS = ["写作", "作文", "论文", "小说", "公文", "排版", "润色"];
const BLOCK_EXCLUDES: Record<string, string[]> = {
  "ai-agent": [...WRITING_WORDS, "图片", "绘图", "视频", "剪辑", "配色"],
  "ai-image": [...WRITING_WORDS, "视频", "剪辑"],
  "ai-video": [...WRITING_WORDS, "图片", "绘图"],
  "ai-office": [...WRITING_WORDS, "视频", "剪辑", "绘图"],
  "ai-writing": ["图片", "绘图", "视频", "剪辑", "配音"],
  "ai-coding": [...WRITING_WORDS, "图片", "视频"],
  "ai-chat": [...WRITING_WORDS, "视频", "剪辑"],
  "ai-audio": [...WRITING_WORDS, "图片"],
  "ai-search": ["写作", "论文", "小说"],
  "ai-design": ["写作", "论文", "小说"],
  "ai-review": ["写作", "论文", "小说"],
  "ai-model": ["写作", "论文", "小说"],
  "ai-prompt": ["写作", "论文"],
  "ai-learning": ["写作", "论文"],
  "ai-platform": ["写作", "论文", "小说"],
  "ai-sidejob": ["写作", "论文"],
};

/**
 * 只影响首页取卡顺序（见 orderBlockSitesByKeywords），不改数据库里的分类归属。
 * 英文关键词统一小写，匹配前站点文本也转小写。
 */
const BLOCK_KEYWORDS: Record<string, string[]> = {
  "ai-writing": ["写作", "作文", "论文", "文案", "小说", "排版", "公文", "润色", "write", "writing", "grammarly", "quillbot", "sudowrite", "paper"],
  "ai-image": ["图像", "图片", "绘图", "画图", "文生图", "图生图", "海报", "logo", "midjourney", "stable diffusion", "flux", "diffusion"],
  "ai-video": ["视频", "剪辑", "数字人", "口播", "短视频", "直播", "sora", "runway", "可灵", "剪映", "heygen", "video"],
  "ai-office": ["办公", "文档", "表格", "ppt", "excel", "会议", "纪要", "简历", "notion", "飞书", "office"],
  "ai-chat": ["聊天", "对话", "问答", "chat", "chatgpt", "claude", "gemini", "助手", "机器人", "bot"],
  "ai-agent": ["智能体", "agent", "工作流", "自动化", "扣子", "coze", "dify", "autogpt", "workflow"],
  "ai-coding": ["代码", "编程", "开发", "程序", "cursor", "copilot", "code", "github", "ide", "调试"],
  "ai-platform": ["平台", "开放平台", "api", "算力", "部署", "接口", "云", "platform"],
  "ai-design": ["设计", "ui", "ux", "figma", "配色", "素材", "图标", "平面", "3d", "design"],
  "ai-audio": ["音频", "音乐", "配音", "语音", "tts", "歌声", "播客", "audio", "voice"],
  "ai-search": ["搜索", "检索", "搜", "perplexity", "search", "查询"],
  "ai-learning": ["学习", "课程", "教育", "教程", "题库", "教学", "知识", "learn"],
  "ai-model": ["大模型", "模型", "llm", "微调", "训练", "推理", "开源", "model", "hugging"],
  "ai-review": ["检测", "查重", "降重", "审核", "识别", "原创度", "aigc", "detect"],
  "ai-prompt": ["提示词", "prompt", "咒语", "指令"],
  "ai-sidejob": ["副业", "赚钱", "变现", "接单", "兼职", "搞钱"],
  community: ["资讯", "新闻", "文章", "社区", "博客"],
  books: ["书籍", "图书", "刊物", "期刊", "杂志", "读物"],
};

/**
 * 壳里每个区块带首批 N 条 id。
 * 2026-11-27 调整：8 → 12。首屏必须"滚动即见内容"，不再靠点击展开；
 * 长尾统一由分类页 /blocks/[key] 承接。
 */
export const SHELL_BLOCK_SITES = 12;
/** 次级面板同理，只带前 6 条。 */
export const SHELL_PANEL_SITES = 6;
/** 首屏卡片简介截断长度：两行（约 96 字），详情页仍取全量 desc。 */
export const HOME_DESC_LIMIT = 96;
/** 右侧栏 / 热门卡需要的热门站点条数。 */
export const HOT_SITE_LIMIT = 24;

async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await getDb().query<RowDataPacket[]>(sql, params);
  return rows as T[];
}

/** 单条 SQL 取站点行 + 标签行，避免「先查站点再逐站查标签」的 N+1。 */async function loadSitesWithTags(ids: string[]): Promise<NavSiteSet> {
  if (!ids.length) return { sites: [] };
  const uniq = [...new Set(ids)];
  const [siteRows, tagRows] = await Promise.all([
    query<NavSiteRow>(
      `SELECT ${SITE_COLUMNS} FROM \`nav_site\` WHERE \`id\` IN (?) AND \`yn\`=1 AND \`status\`=1`,
      [uniq]
    ),
    query<NavTagRow>(
      `SELECT st.\`siteId\`, t.\`kind\`, t.\`name\` FROM \`nav_site_tag\` st
         JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\`
        WHERE st.\`yn\`=1 AND t.\`yn\`=1 AND st.\`siteId\` IN (?)`,
      [uniq]
    ),
  ]);
  // 保持调用方给的 id 顺序（热门位次 / 区块推荐序都依赖它）
  const byId = new Map(siteRows.map((row) => [row.id, row]));
  const ordered = uniq.map((id) => byId.get(id)).filter(Boolean) as NavSiteRow[];
  return buildSiteSet(ordered, tagRows);
}

/** 区块 / 面板骨架 + tab（一次取齐，壳与页面共用）。 */
async function loadBlockStructure(): Promise<{
  blocks: NavBlock[];
  panels: NavPanel[];
  sidebarItems: NavSidebarItem[];
}> {
  const [blockRows, memberRows, tabRows] = await Promise.all([
    query<NavBlockRow>(
      `SELECT \`id\`,\`blockKey\`,\`title\`,\`icon\`,\`layout\`,\`surface\`,\`sort\` FROM \`nav_block\`
        WHERE \`yn\`=1 AND \`status\`=1 ORDER BY \`surface\` ASC, \`sort\` ASC`
    ),
    query<NavBlockMemberRow>(
      `SELECT sb.\`blockId\`, sb.\`siteId\` FROM \`nav_site_block\` sb
         JOIN \`nav_block\` b ON b.\`id\`=sb.\`blockId\`
         JOIN \`nav_site\` s ON s.\`id\`=sb.\`siteId\`
        WHERE sb.\`yn\`=1 AND b.\`yn\`=1 AND b.\`status\`=1 AND s.\`yn\`=1 AND s.\`status\`=1
        ORDER BY sb.\`sort\` ASC`
    ),
    query<NavBlockTabRow>(
      `SELECT \`blockId\`,\`tabKey\`,\`label\` FROM \`nav_block_tab\` WHERE \`yn\`=1 ORDER BY \`sort\` ASC`
    ),
  ]);
  return buildBlocks(blockRows, memberRows, tabRows);
}

/** 热度口径（服务端判定，页面不得自行改判）。 */
async function loadHeatMode(): Promise<HeatMode> {
  const [{ covered } = { covered: 0 }] = await query<{ covered: number }>(
    `SELECT COUNT(DISTINCT \`siteId\`) AS \`covered\` FROM \`nav_site_event\`
      WHERE \`eventType\`='visit' AND \`createTime\` >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [HEAT_FORMULA.visitWindowDays]
  );
  return Number(covered) >= HEAT_MIN_RANKED_SITES ? "live" : "recommend";
}

/**
 * 导航壳（布局层唯一数据源）：
 * 只有区块骨架 + 索引 + 全站计数，**不含**站点数组，也不再把 sites / siteById 各序列化一遍。
 */
export async function getNavShell(): Promise<NavShell> {
  const [{ blocks, panels, sidebarItems }, totalRows, hotRows, heatMode, content, siteTextRows, adRows] = await Promise.all([
    loadBlockStructure(),
    query<{ total: number }>(
      "SELECT COUNT(*) AS `total` FROM `nav_site` WHERE `yn`=1 AND `status`=1"
    ),
    query<{ id: string }>(
      `SELECT \`id\` FROM \`nav_site\` WHERE \`yn\`=1 AND \`status\`=1 AND \`isHot\`=1
        ORDER BY \`sort\` ASC LIMIT ?`,
      [HOT_SITE_LIMIT]
    ),
    loadHeatMode(),
    getFeaturedContent(),
    // 首页取卡的排序依据：名称 + 简介（874 行，只在建壳时取一次）
    query<{ id: string; text: string | null }>(
      "SELECT `id`, CONCAT_WS(' ', `name`, COALESCE(`description`, '')) AS `text` FROM `nav_site` WHERE `yn`=1"
    ),
    // 首页热门卡广告位：在投 + 时间窗内（空 startAt/endAt 视为永久有效）
    query<NavAd>(
      `SELECT \`id\`,\`position\`,\`title\`,\`image\`,\`url\` FROM \`nav_ad\`
        WHERE \`position\`='home_top' AND \`status\`=1 AND \`yn\`=1
          AND (\`startAt\` IS NULL OR \`startAt\` <= NOW())
          AND (\`endAt\` IS NULL OR \`endAt\` >= NOW())
        ORDER BY \`sort\` ASC, \`id\` ASC LIMIT 9`
    ),
  ]);

  const hotSiteIds = hotRows.map((row) => row.id);
  if (!hotSiteIds.length) {
    for (const id of (blocks.find((b) => b.id === "recommend")?.siteIds ?? []).slice(0, HOT_SITE_LIMIT)) {
      hotSiteIds.push(id);
    }
  }

  const siteText = new Map(
    siteTextRows.map((row) => [row.id, (row.text ?? "").toLowerCase()])
  );
  const orderedBlocks = orderBlockSitesByKeywords(blocks, siteText, BLOCK_KEYWORDS, BLOCK_EXCLUDES);

  /**
   * 首页不再重复卡：
   * - hot / recommend 本质是「热门榜单」，顶部 HotSection 已经完整展示，留着只会空白或与榜单重复；
   * - 其余分类按关键词把「更像本类」的站点排前面，再按窄区块优先领 12 条，互相不重复。
   */
  const homeBlocks = claimHomeBlockSites(
    orderedBlocks.filter((block) => block.id !== "hot" && block.id !== "recommend"),
    hotSiteIds
  )
    // 只丢「没有任何站点」的站点型区块；资讯 / 书籍区块本来就靠 articles、books 渲染
    .filter((block) => block.layout !== "site" || block.siteIds.length > 0)
    .map((block) => ({ ...block, siteIds: block.siteIds.slice(0, SHELL_BLOCK_SITES) }));
  const visibleBlockIds = new Set(homeBlocks.map((block) => block.id));

  return {
    blocks: homeBlocks,
    panels: panels.map((panel) => ({ ...panel, siteIds: panel.siteIds.slice(0, SHELL_PANEL_SITES) })),
    sidebarItems: sidebarItems.filter((item) => visibleBlockIds.has(item.id)),
    hotSiteIds,
    articles: content.articles,
    books: content.books,
    ads: adRows,
    total: Number(totalRows[0]?.total ?? 0),
    heatMode,
  };
}

/**
 * 首页首屏站点：**全部**站点型区块各取前 12 条 + 热门位，一次查询批量取。
 * 2026-11-27：去掉「只取前 6 个区块」的限制——旧限制让其余 15 个区块 0 卡片，
 * 滚动下去中间是空的，用户必须逐块点「展开全部」。
 */
export async function getHomeSiteSet(blocks: NavBlock[], hotSiteIds: string[]): Promise<NavSiteSet> {
  const ids: string[] = [];
  const siteBlocks = blocks.filter((block) => block.layout === "site");
  for (const block of siteBlocks) ids.push(...block.siteIds.slice(0, SHELL_BLOCK_SITES));
  ids.push(...hotSiteIds);

  // 资讯 / 书封两类卡片的数据来自静态 featured 列表，不需要站点行
  const set = await loadSitesWithTags(ids);
  // 首屏卡片只展示 1~2 行简介，库里 81 字均长整段下发会白白撑大 RSC（HTML 里还重复一份）
  return {
    sites: set.sites.map((site) => ({
      ...site,
      desc:
        site.desc.length > HOME_DESC_LIMIT
          ? `${site.desc.slice(0, HOME_DESC_LIMIT)}…`
          : site.desc,
    })),
  };
}

/** 区块分页：`/api/nav/blocks` 与「展开全部 / more+」共用，支持子分类与关键词过滤。 */
export async function getBlockPage(
  blockKey: string,
  options: { page?: number; size?: number; sub?: string; q?: string; surface?: "home" | "secondary" } = {}
): Promise<{ block: { id: string; title: string; total: number } | null; items: NavSite[]; total: number }> {
  // 次级页的面板同样是 nav_block 行，只是 surface='secondary'；默认仍按首页查，避免改变旧调用语义
  const surface = options.surface === "secondary" ? "secondary" : "home";
  const blockRows = await query<NavBlockRow>(
    `SELECT \`id\`,\`blockKey\`,\`title\` FROM \`nav_block\`
      WHERE \`blockKey\`=? AND \`surface\`=? AND \`yn\`=1 AND \`status\`=1 LIMIT 1`,
    [blockKey, surface]
  );
  if (!blockRows.length) return { block: null, items: [], total: 0 };

  const block = blockRows[0];
  const page = Math.max(0, options.page ?? 0);
  const size = Math.min(48, Math.max(1, options.size ?? 24));
  const sub = options.sub?.trim() || null;
  const q = options.q?.trim() || null;

  // 过滤条件下推到 SQL：只查当前页，不在客户端做全量遍历
  const filter = `
    ${sub ? "AND EXISTS (SELECT 1 FROM `nav_site_tag` st JOIN `nav_tag` t ON t.`id`=st.`tagId` WHERE st.`siteId`=s.`id` AND st.`yn`=1 AND t.`yn`=1 AND t.`name`=?)" : ""}
    ${q ? "AND (s.`name` LIKE ? OR s.`description` LIKE ?)" : ""}`;
  const params: unknown[] = [block.id];
  if (sub) params.push(sub);
  if (q) params.push(`%${q}%`, `%${q}%`);

  const baseFrom = `FROM \`nav_site_block\` sb JOIN \`nav_site\` s ON s.\`id\`=sb.\`siteId\`
    WHERE sb.\`blockId\`=? AND sb.\`yn\`=1 AND s.\`yn\`=1 AND s.\`status\`=1 ${filter}`;

  const [rows, count] = await Promise.all([
    query<NavSiteRow>(
      `SELECT s.\`id\`,s.\`slug\`,s.\`name\`,s.\`url\`,s.\`description\`,s.\`icon\`,s.\`views\`,s.\`likes\`,s.\`isHot\`,s.\`sort\`,s.\`firstSeenAt\`,s.\`lastSeenAt\`
         ${baseFrom}
        ORDER BY sb.\`sort\` ASC
        LIMIT ? OFFSET ?`,
      [...params, size, page * size]
    ),
    query<{ total: number }>(`SELECT COUNT(*) AS \`total\` ${baseFrom}`, params),
  ]);
  const set = await loadSitesWithTags(rows.map((row) => row.id));
  const byId = new Map(set.sites.map((site) => [site.id, site]));
  return {
    block: { id: block.blockKey, title: block.title, total: Number(count[0]?.total ?? 0) },
    // 保持 SQL 的推荐序，而非 IN 查询返回的库内顺序
    items: rows.map((row) => byId.get(row.id)).filter(Boolean) as NavSite[],
    total: Number(count[0]?.total ?? 0),
  };
}

/** 按 id 批量取站点（书签 / AI 找站 / 快速预览用）。 */
export async function getSitesByIds(ids: string[]): Promise<NavSiteSet> {
  return loadSitesWithTags(ids);
}

/** 详情页：当前站点 + 所属分类 + 同分类相关站点（一批只走 3 条 SQL）。 */
export async function getSitePageData(slug: string): Promise<{
  site: NavSite | null;
  blocks: { id: string; title: string }[];
  related: NavSiteSet;
}> {
  const site = await getSiteBySlug(slug);
  if (!site) return { site: null, blocks: [], related: { sites: [] } };

  const [blocks, siblings] = await Promise.all([
    getSiteBlocks(site.id),
    query<{ siteId: string }>(
      `SELECT sb.\`siteId\` FROM \`nav_site_block\` sb
         JOIN \`nav_block\` b ON b.\`id\`=sb.\`blockId\`
        WHERE sb.\`yn\`=1 AND b.\`yn\`=1 AND b.\`status\`=1 AND b.\`surface\`='home'
          AND sb.\`blockId\` IN (SELECT sb2.\`blockId\` FROM \`nav_site_block\` sb2 WHERE sb2.\`siteId\`=? AND sb2.\`yn\`=1)
          AND sb.\`siteId\`<>?
        ORDER BY sb.\`sort\` ASC LIMIT 12`,
      [site.id, site.id]
    ),
  ]);
  const related = await loadSitesWithTags(siblings.map((row) => row.siteId));
  return { site, blocks, related };
}

/** 次级面板页：面板内全部站点（截断到每面板 20 条，够一屏快捷入口）。 */
export async function getSecondarySiteSet(panels: NavPanel[]): Promise<NavSiteSet> {
  const ids = panels.flatMap((panel) => panel.siteIds.slice(0, 20));
  return loadSitesWithTags(ids);
}

/** 标签云页：直接在 SQL 里按「分类 × 标签」聚合，不再为了标签把全站站点发到浏览器。 */
export async function getTagBoard(): Promise<{
  groups: { title: string; icon: string; tags: { tag: string; count: number }[] }[];
  leftovers: { tag: string; count: number }[];
  totalTags: number;
  totalSites: number;
  totalBlocks: number;
}> {
  const [rows, globalRows, totalSites, totalBlocks] = await Promise.all([
    query<{ blockKey: string; title: string; icon: string | null; tag: string; count: number }>(
      `SELECT b.\`blockKey\`, b.\`title\`, b.\`icon\`, t.\`name\` AS \`tag\`, COUNT(DISTINCT sb.\`siteId\`) AS \`count\`
         FROM \`nav_block\` b
         JOIN \`nav_site_block\` sb ON sb.\`blockId\`=b.\`id\` AND sb.\`yn\`=1
         JOIN \`nav_site\` s ON s.\`id\`=sb.\`siteId\` AND s.\`yn\`=1 AND s.\`status\`=1
         JOIN \`nav_site_tag\` st ON st.\`siteId\`=s.\`id\` AND st.\`yn\`=1
         JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\` AND t.\`yn\`=1
        WHERE b.\`yn\`=1 AND b.\`status\`=1 AND b.\`surface\`='home'
        GROUP BY b.\`blockKey\`, b.\`title\`, b.\`icon\`, t.\`name\``
    ),
    query<{ tag: string; count: number }>(
      `SELECT t.\`name\` AS \`tag\`, COUNT(DISTINCT st.\`siteId\`) AS \`count\`
         FROM \`nav_tag\` t JOIN \`nav_site_tag\` st ON st.\`tagId\`=t.\`id\` AND st.\`yn\`=1
         JOIN \`nav_site\` s ON s.\`id\`=st.\`siteId\` AND s.\`yn\`=1 AND s.\`status\`=1
        WHERE t.\`yn\`=1 GROUP BY t.\`name\` ORDER BY \`count\` DESC`
    ),
    query<{ total: number }>("SELECT COUNT(*) AS `total` FROM `nav_site` WHERE `yn`=1 AND `status`=1"),
    query<{ total: number }>("SELECT COUNT(*) AS `total` FROM `nav_block` WHERE `yn`=1 AND `status`=1 AND `surface`='home'"),
  ]);

  const groupMap = new Map<string, { title: string; icon: string; tags: Map<string, number> }>();
  for (const row of rows) {
    const entry = groupMap.get(row.blockKey) ?? { title: row.title, icon: row.icon ?? "Sparkles", tags: new Map() };
    entry.tags.set(row.tag, Number(row.count) || 0);
    groupMap.set(row.blockKey, entry);
  }

  // 一个标签常同时命中多个分类：只归到第一个分类，避免同一标签在页面上重复几十次把体积撑爆
  const grouped = new Set<string>();
  const groups = [...groupMap.entries()].map(([, entry]) => {
    const picked: { tag: string; count: number }[] = [];
    const sorted = [...entry.tags.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh"));
    for (const item of sorted) {
      if (grouped.has(item.tag)) continue;
      grouped.add(item.tag);
      picked.push(item);
      if (picked.length >= 24) break; // 每类最多 24 个：够看，不铺满七屏
    }
    return { title: entry.title, icon: entry.icon, tags: picked };
  });

  const leftovers = globalRows
    .map((row) => ({ tag: row.tag, count: Number(row.count) || 0 }))
    .filter((row) => !grouped.has(row.tag))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh"))
    .slice(0, 60);

  return {
    groups,
    leftovers,
    totalTags: globalRows.length,
    totalSites: Number(totalSites[0]?.total ?? 0),
    totalBlocks: Number(totalBlocks[0]?.total ?? 0),
  };
}

/** 取单站点的标签（keyword / sub / category）。 */
async function tagsOfSite(siteId: string) {
  const rows = await query<NavTagRow>(
    `SELECT st.\`siteId\`, t.\`kind\`, t.\`name\` FROM \`nav_site_tag\` st
       JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\`
      WHERE st.\`yn\`=1 AND t.\`yn\`=1 AND st.\`siteId\`=?`,
    [siteId]
  );
  const tags: string[] = [];
  const subs: string[] = [];
  for (const row of rows) (row.kind === "sub" ? subs : tags).push(row.name);
  return { tags, subs };
}

/** 按 slug 取站点（详情页 / generateMetadata 用）。 */
export async function getSiteBySlug(slug: string): Promise<NavSite | null> {
  const rows = await query<NavSiteRow>(
    `SELECT ${SITE_COLUMNS} FROM \`nav_site\` WHERE \`slug\`=? AND \`yn\`=1 AND \`status\`=1 LIMIT 1`,
    [slug]
  );
  if (!rows.length) return null;
  const site = toNavSite(rows[0], new Map());
  const [{ count } = { count: 0 }] = await query<{ count: number }>(
    "SELECT COUNT(*) AS `count` FROM `nav_site_comment` WHERE `siteId`=? AND `yn`=1 AND `status`=1",
    [site.id]
  );
  const { tags, subs } = await tagsOfSite(site.id);
  return { ...site, tags, subs, commentCount: Number(count) || 0 };
}

/** sitemap 用：只取「有 slug 的在线站点」，一条 SQL 拿全量轻量字段。 */
export async function listSiteSlugs(): Promise<{ slug: string; updatedAt: Date | null }[]> {
  const rows = await query<{ slug: string; lastSeenAt: Date | string | null }>(
    "SELECT `slug`,`lastSeenAt` FROM `nav_site` WHERE `yn`=1 AND `status`=1 AND `slug`<>'' ORDER BY `views` DESC",
    []
  );
  return rows.map((row) => ({
    slug: row.slug,
    updatedAt: row.lastSeenAt ? new Date(row.lastSeenAt) : null,
  }));
}

/** 站点存在的轻量校验（收藏 / 评论 / 埋点接口用，避免拉全表）。 */
export async function siteExists(id: string): Promise<boolean> {
  if (!id) return false;
  const rows = await query<{ id: string }>(
    "SELECT `id` FROM `nav_site` WHERE `id`=? AND `yn`=1 AND `status`=1 LIMIT 1",
    [id]
  );
  return rows.length > 0;
}

/** 按出站地址反查站点（/go 中转统计来源）。 */
export async function resolveSiteByUrl(url: string): Promise<{ id: string; slug: string } | null> {
  const key = urlKeyOf(url);
  if (!key) return null;
  const rows = await query<{ id: string; slug: string }>(
    "SELECT `id`,`slug` FROM `nav_site` WHERE `urlKey`=? AND `yn`=1 LIMIT 1",
    [key]
  );
  return rows[0] ?? null;
}

/** 某标签下的站点（/tags/[tag] 用）。 */
export async function getSitesByTag(name: string): Promise<NavSite[]> {
  const rows = await query<NavSiteRow>(
    `SELECT s.\`id\`,s.\`slug\`,s.\`name\`,s.\`url\`,s.\`description\`,s.\`icon\`,s.\`views\`,s.\`likes\`,s.\`isHot\`,s.\`sort\`,s.\`firstSeenAt\`,s.\`lastSeenAt\`
       FROM \`nav_site\` s
       JOIN \`nav_site_tag\` st ON st.\`siteId\`=s.\`id\`
       JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\`
      WHERE t.\`name\`=? AND st.\`yn\`=1 AND t.\`yn\`=1 AND s.\`yn\`=1 AND s.\`status\`=1
      ORDER BY s.\`isHot\` DESC, s.\`views\` DESC LIMIT 200`,
    [name]
  );
  const tagRows = await query<NavTagRow>(
    `SELECT st.\`siteId\`, t.\`kind\`, t.\`name\` FROM \`nav_site_tag\` st
       JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\` WHERE st.\`yn\`=1 AND t.\`yn\`=1`
  );
  const set = buildSiteSet(rows, tagRows);
  return set.sites;
}

/** 关键词搜索：名称 / 描述 / 标签三路匹配，限定上线站点。 */
export async function searchSites(keyword: string, limit = 60): Promise<NavSite[]> {
  const result = await searchSitesPage({ q: keyword, size: limit });
  return result.items;
}

/** 搜索分页（`/api/nav/search` 用）：返回命中总数，前端不必再全量遍历。 */
export async function searchSitesPage(
  options: { q?: string; tag?: string; blockKey?: string; page?: number; size?: number } = {}
): Promise<{ items: NavSite[]; total: number }> {
  const q = options.q?.trim();
  const tag = options.tag?.trim();
  const blockKey = options.blockKey?.trim();
  if (!q && !tag) return { items: [], total: 0 };

  const page = Math.max(0, options.page ?? 0);
  const size = Math.min(48, Math.max(1, options.size ?? 12));
  const filters: string[] = ["s.`yn`=1", "s.`status`=1"];
  const params: unknown[] = [];
  if (q) {
    filters.push("(s.`name` LIKE ? OR s.`description` LIKE ? OR EXISTS (SELECT 1 FROM `nav_site_tag` st JOIN `nav_tag` t ON t.`id`=st.`tagId` WHERE st.`siteId`=s.`id` AND st.`yn`=1 AND t.`yn`=1 AND t.`name` LIKE ?))");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (tag) {
    filters.push("EXISTS (SELECT 1 FROM `nav_site_tag` st JOIN `nav_tag` t ON t.`id`=st.`tagId` WHERE st.`siteId`=s.`id` AND st.`yn`=1 AND t.`yn`=1 AND t.`name`=?)");
    params.push(tag);
  }
  if (blockKey) {
    // 结果页的「网址 / 文章 / 软件 / 书籍」tab 用区块归属过滤，避免客户端二次全量筛选
    filters.push("EXISTS (SELECT 1 FROM `nav_site_block` sb JOIN `nav_block` b ON b.`id`=sb.`blockId` WHERE sb.`siteId`=s.`id` AND sb.`yn`=1 AND b.`yn`=1 AND b.`blockKey`=?)");
    params.push(blockKey);
  }
  const where = filters.join(" AND ");

  const [rows, count] = await Promise.all([
    query<NavSiteRow>(
      `SELECT s.\`id\`,s.\`slug\`,s.\`name\`,s.\`url\`,s.\`description\`,s.\`icon\`,s.\`views\`,s.\`likes\`,s.\`isHot\`,s.\`sort\`,s.\`firstSeenAt\`,s.\`lastSeenAt\`
         FROM \`nav_site\` s WHERE ${where}
        ORDER BY s.\`isHot\` DESC, s.\`sort\` ASC
        LIMIT ? OFFSET ?`,
      [...params, size, page * size]
    ),
    query<{ total: number }>(`SELECT COUNT(*) AS \`total\` FROM \`nav_site\` s WHERE ${where}`, params),
  ]);
  const ids = rows.map((row) => row.id);
  const set = await loadSitesWithTags(ids);
  const byId = new Map(set.sites.map((site) => [site.id, site]));
  return {
    items: ids.map((id) => byId.get(id)).filter(Boolean) as NavSite[],
    total: Number(count[0]?.total ?? 0),
  };
}

/** 排行榜：热度 / 浏览 / 点赞三档，按数值列直接排序。 */
export async function getRankedSites(metric: "views" | "likes" | "favCount" | "hot", limit = 100): Promise<NavSite[]> {
  const order = metric === "hot" ? "`isHot` DESC, `views` DESC" : `\`${metric}\` DESC, \`sort\` ASC`;
  const rows = await query<NavSiteRow>(
    `SELECT ${SITE_COLUMNS} FROM \`nav_site\` WHERE \`yn\`=1 AND \`status\`=1 ORDER BY ${order} LIMIT ?`,
    [limit]
  );
  const tagRows = await query<NavTagRow>(
    `SELECT st.\`siteId\`, t.\`kind\`, t.\`name\` FROM \`nav_site_tag\` st
       JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\` WHERE st.\`yn\`=1 AND t.\`yn\`=1`
  );
  return buildSiteSet(rows, tagRows).sites;
}

/** 热门标签（详情页标签云 / 侧栏用），按真实关联站点数排序。 */
export async function getTopTags(limit = 40): Promise<{ tag: string; count: number }[]> {
  const rows = await query<{ tag: string; count: number }>(
    `SELECT t.\`name\` AS \`tag\`, COUNT(DISTINCT st.\`siteId\`) AS \`count\`
       FROM \`nav_tag\` t JOIN \`nav_site_tag\` st ON st.\`tagId\`=t.\`id\` AND st.\`yn\`=1
       JOIN \`nav_site\` s ON s.\`id\`=st.\`siteId\` AND s.\`yn\`=1 AND s.\`status\`=1
      WHERE t.\`yn\`=1 GROUP BY t.\`name\` ORDER BY \`count\` DESC, t.\`name\` ASC LIMIT ?`,
    [limit]
  );
  return rows.map((row) => ({ tag: row.tag, count: Number(row.count) || 0 }));
}

/** 站点所在区块（详情页"所属分类"展示）。 */
export async function getSiteBlocks(siteId: string): Promise<{ id: string; title: string }[]> {
  return query<{ id: string; title: string }>(
    `SELECT b.\`blockKey\` AS \`id\`, b.\`title\` FROM \`nav_site_block\` sb
       JOIN \`nav_block\` b ON b.\`id\`=sb.\`blockId\`
      WHERE sb.\`siteId\`=? AND sb.\`yn\`=1 AND b.\`yn\`=1 AND b.\`surface\`='home'
      ORDER BY b.\`sort\` ASC`,
    [siteId]
  );
}

/* ---------------------------------------------------------------------------
 * 社区资讯 / 书籍期刊
 * 2026-11-27：原先写死在 src/data/featured.ts，卡片 href 还指向原型站 nav.iowen.cn，
 * 点卡片等于把人送去别的站。改为入库（sql/012）+ 站内详情页，卡片不再外链。
 * ------------------------------------------------------------------------- */

type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  sub: string;
  tags: string;
  thumb: string;
  publishedAt: Date | string | null;
  views: string;
  likes: string;
  body?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
};

type BookRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  sub: string;
  tags: string;
  cover: string;
  author: string | null;
  body?: string | null;
  sourceUrl?: string | null;
};

/** "科技,资讯" -> ["科技","资讯"]；空串要得到空数组，不能是 [""]。 */
function splitTags(raw: string): string[] {
  return raw ? raw.split(",").map((tag) => tag.trim()).filter(Boolean) : [];
}

/** DATETIME 统一转 ISO，客户端时间组件只认 ISO。 */
function toIso(value: Date | string | null): string {
  if (!value) return new Date(0).toISOString();
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toNavArticle(row: ArticleRow): NavArticle {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    desc: row.description ?? "",
    sub: row.sub,
    tags: splitTags(row.tags),
    thumb: row.thumb,
    date: toIso(row.publishedAt),
    views: row.views || "0",
    likes: row.likes || "0",
  };
}

function toNavBook(row: BookRow): NavBook {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    desc: row.description ?? "",
    sub: row.sub,
    tags: splitTags(row.tags),
    cover: row.cover,
    author: row.author ?? "",
  };
}

/** 首页两类卡片数据：随壳下发，各限 12 条，别再让客户端 import 静态数组。 */
export async function getFeaturedContent(): Promise<{ articles: NavArticle[]; books: NavBook[] }> {
  const [articleRows, bookRows] = await Promise.all([
    query<ArticleRow>(
      `SELECT \`id\`,\`slug\`,\`title\`,\`description\`,\`sub\`,\`tags\`,\`thumb\`,\`publishedAt\`,\`views\`,\`likes\`
         FROM \`nav_article\` WHERE \`yn\`=1 ORDER BY \`sort\` ASC, \`publishedAt\` DESC LIMIT 12`
    ),
    query<BookRow>(
      `SELECT \`id\`,\`slug\`,\`title\`,\`description\`,\`sub\`,\`tags\`,\`cover\`,\`author\`
         FROM \`nav_book\` WHERE \`yn\`=1 ORDER BY \`sort\` ASC LIMIT 12`
    ),
  ]);
  return {
    articles: articleRows.map(toNavArticle),
    books: bookRows.map(toNavBook),
  };
}

export async function getArticleBySlug(slug: string): Promise<NavArticleDetail | null> {
  const rows = await query<ArticleRow>(
    `SELECT \`id\`,\`slug\`,\`title\`,\`description\`,\`body\`,\`sub\`,\`tags\`,\`thumb\`,\`publishedAt\`,\`views\`,\`likes\`,\`sourceUrl\`,\`sourceName\`
       FROM \`nav_article\` WHERE \`slug\`=? AND \`yn\`=1 LIMIT 1`,
    [slug]
  );
  const row = rows[0];
  if (!row) return null;
  return { ...toNavArticle(row), body: row.body ?? "", sourceUrl: row.sourceUrl ?? null, sourceName: row.sourceName ?? null };
}

export async function getBookBySlug(slug: string): Promise<NavBookDetail | null> {
  const rows = await query<BookRow>(
    `SELECT \`id\`,\`slug\`,\`title\`,\`description\`,\`body\`,\`sub\`,\`tags\`,\`cover\`,\`author\`,\`sourceUrl\`
       FROM \`nav_book\` WHERE \`slug\`=? AND \`yn\`=1 LIMIT 1`,
    [slug]
  );
  const row = rows[0];
  if (!row) return null;
  return { ...toNavBook(row), body: row.body ?? "", sourceUrl: row.sourceUrl ?? null };
}

export { formatCount };



