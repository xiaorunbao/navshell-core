/** nav 内容域共享类型：DB 行 -> 视图对象后，客户端组件依赖的结构保持不变。 */

export type NavSite = {
  id: string;
  /** 路由片段，详情页 URL 使用它（与库内 nav_site.slug 一致） */
  slug: string;
  name: string;
  url: string;
  desc: string;
  icon: string;
  tags: string[];
  views: string;
  likes: string;
  subs: string[];
  /** 收录时间（库内 firstSeenAt），无真实数据为 null */
  firstSeenAt: string | null;
  /** 最近更新时间（库内 lastSeenAt），无真实数据为 null */
  lastSeenAt: string | null;
  /** 评论数：库内真实计数，列表快照已聚合，详情页单独统计 */
  commentCount: number;
};

export type NavBlock = {
  id: string;
  title: string;
  icon: string;
  subs: { id: string; label: string }[];
  /** 本批发下去的站点 id（壳里只放首批 8 条，长尾走 /api/nav/blocks 分页） */
  siteIds: string[];
  /** 区块内站点总数：用于「展开全部 N 个站点」，不依赖已下发条数 */
  siteCount: number;
  /** 卡片形态：site（站点卡）/ article（资讯卡）/ book（书封卡） */
  layout: "site" | "article" | "book";
};

export type NavPanel = {
  id: string;
  title: string;
  icon: string;
  tabs: { id: string; label: string }[];
  siteIds: string[];
  siteCount: number;
};

export type NavSidebarItem = { id: string; name: string; icon: string; children?: string[] };

/** 社区资讯条目（库内 nav_article，卡片与详情页共用）。 */
export type NavArticle = {
  id: string;
  slug: string;
  title: string;
  desc: string;
  sub: string;
  tags: string[];
  thumb: string;
  /** ISO 字符串，客户端 RelativeTime 直接消费 */
  date: string;
  views: string;
  likes: string;
};

/** 书籍期刊条目（库内 nav_book）。 */
export type NavBook = {
  id: string;
  slug: string;
  title: string;
  desc: string;
  sub: string;
  tags: string[];
  cover: string;
  author: string;
};

export type NavArticleDetail = NavArticle & {
  body: string;
  sourceUrl: string | null;
  sourceName: string | null;
};

export type NavBookDetail = NavBook & {
  body: string;
  sourceUrl: string | null;
};


export type NavTag = { tag: string; count: number };

/** 广告条目（库内 nav_ad，随壳下发，只含在投的）。 */
export type NavAd = {
  id: string;
  /** 投放位：home_top / right_rail / detail_side */
  position: string;
  title: string;
  image: string | null;
  url: string;
};

/** 布局层下发的「导航壳」：只有区块骨架与索引，不含站点数组。 */
export type NavShell = {
  blocks: NavBlock[];
  panels: NavPanel[];
  sidebarItems: NavSidebarItem[];
  hotSiteIds: string[];
  /** 社区资讯 / 书籍期刊：随壳下发（各不到 10 条），避免首页再为两类卡片单独拉接口 */
  articles: NavArticle[];
  books: NavBook[];
  /** 首页热门卡广告位（home_top，在投 + 时间窗内，按 sort 升序） */
  ads: NavAd[];
  /** 全站上线站点数（不做 count 时用它，别拿 siteById 长度冒充） */
  total: number;
  /** 热度口径：live=有埋点可排名 / recommend=无数据只给推荐序（服务端判定，客户端不得自行改判） */
  heatMode: "live" | "recommend";
};

/** 页面级站点数据：每个页面只带自己首屏/详情需要的那一批（siteById 由客户端派生，不重复序列化）。 */
export type NavSiteSet = {
  sites: NavSite[];
};

/** 壳 + 页面站点合并后的视图（兼容组件里 `useNavData()` 的旧读法）。 */
export type NavSnapshot = NavShell & NavSiteSet;

export type NavSiteRow = {
  id: string;
  slug: string;
  name: string;
  url: string;
  description: string | null;
  icon: string | null;
  views: number;
  likes: number;
  isHot: number;
  sort: number;
  firstSeenAt: string | Date | null;
  lastSeenAt: string | Date | null;
  /** 评论计数由聚合查询回填，单点查询时为可选 */
  commentCount?: number;
};

export type NavBlockRow = {
  id: string;
  blockKey: string;
  title: string;
  icon: string | null;
  layout: string;
  surface: string;
  sort: number;
};

export type NavBlockMemberRow = { blockId: string; siteId: string };
export type NavBlockTabRow = { blockId: string; tabKey: string; label: string };
export type NavTagRow = { siteId: string; kind: string; name: string };

