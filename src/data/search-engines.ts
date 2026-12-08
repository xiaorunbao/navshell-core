/**
 * 首页英雄区搜索聚合数据（对齐原型 iowen 的「站内 / 常用 / 工具 / 社区 / 生活 / 求职」六组）。
 *
 * 约定：url 模板用 `{q}` 占位关键词，没有占位符表示该站只跳首页（如 12306 必须站内选票）；
 * 站内的 url 为空串，表示走本地 /search 路由而不是外链。
 */
export type SearchEngine = {
  label: string;
  url: string;
};

export type SearchGroup = {
  id: string;
  label: string;
  engines: SearchEngine[];
};

export const SEARCH_GROUPS: SearchGroup[] = [
  {
    id: "internal",
    label: "站内",
    engines: [{ label: "站内", url: "" }],
  },
  {
    id: "common",
    label: "常用",
    engines: [
      { label: "百度", url: "https://www.baidu.com/s?wd={q}" },
      { label: "Google", url: "https://www.google.com/search?q={q}" },
      { label: "Bing", url: "https://www.bing.com/search?q={q}" },
      { label: "360", url: "https://www.so.com/s?q={q}" },
      { label: "搜狗", url: "https://www.sogou.com/web?query={q}" },
    ],
  },
  {
    id: "tools",
    label: "工具",
    engines: [
      { label: "淘宝", url: "https://s.taobao.com/search?q={q}" },
      { label: "京东", url: "https://search.jd.com/Search?keyword={q}" },
      // 12306 查票必须在站内选站选日，这里只做入口
      { label: "12306", url: "https://www.12306.cn/index/" },
      { label: "快递100", url: "https://www.kuaidi100.com/?nu={q}" },
    ],
  },
  {
    id: "community",
    label: "社区",
    engines: [
      { label: "知乎", url: "https://www.zhihu.com/search?type=content&q={q}" },
      { label: "微博", url: "https://s.weibo.com/weibo?q={q}" },
      { label: "小红书", url: "https://www.xiaohongshu.com/search_result?keyword={q}" },
      { label: "微信", url: "https://weixin.sogou.com/weixin?type=2&query={q}" },
    ],
  },
  {
    id: "life",
    label: "生活",
    engines: [
      { label: "下厨房", url: "https://www.xiachufang.com/search/?keyword={q}" },
      { label: "豆瓣", url: "https://www.douban.com/search?q={q}" },
      { label: "高德地图", url: "https://www.amap.com/search?query={q}" },
    ],
  },
  {
    id: "job",
    label: "求职",
    engines: [
      { label: "智联招聘", url: "https://sou.zhaopin.com/?kw={q}" },
      { label: "前程无忧", url: "https://we.51job.com/pc/search?keyword={q}" },
      { label: "BOSS直聘", url: "https://www.zhipin.com/web/geek/job?query={q}" },
      { label: "拉勾", url: "https://www.lagou.com/wn/jobs?kd={q}" },
    ],
  },
];

/** 展平后的引擎清单：提交表单时按 label 反查，不关心当前选中哪一组。 */
export const ALL_ENGINES: SearchEngine[] = SEARCH_GROUPS.flatMap((group) => group.engines);

/** 默认引擎（站内）。 */
export const DEFAULT_ENGINE = "站内";

/** 按 label 找引擎；找不到回落站内，避免历史 localStorage 里的脏值把搜索打断。 */
export function findEngine(label: string): SearchEngine {
  return ALL_ENGINES.find((item) => item.label === label) ?? ALL_ENGINES[0];
}

/** 当前引擎属于哪一组：用于首屏还原分组高亮。 */
export function groupOf(label: string): SearchGroup {
  return SEARCH_GROUPS.find((group) => group.engines.some((item) => item.label === label)) ?? SEARCH_GROUPS[0];
}

/**
 * 拼最终搜索地址：有 `{q}` 占位的替换关键词，没有占位的直接回模板本身；
 * 空关键词一律回该引擎首页/工具页，不让用户点出「?wd=」这种半截链接。
 */
export function buildEngineUrl(engine: SearchEngine, keyword: string): string {
  const q = keyword.trim();
  if (!engine.url) return "";
  // 空关键词：占位符直接摘掉，落到引擎首页，而不是留下 "?wd=" 这种半截链接
  if (!q) return engine.url.replace("{q}", "");
  return engine.url.includes("{q}") ? engine.url.replace("{q}", encodeURIComponent(q)) : engine.url;
}

/** 站长工具：原型首页工具区同款五项，全部外链新窗口打开（地址已实测 200）。 */
export const WEBMASTER_TOOLS = [
  { label: "权重查询", url: "https://rank.chinaz.com/", hint: "百度 PC/移动权重" },
  { label: "友链检测", url: "https://link.chinaz.com/", hint: "反链与友情链接排查" },
  { label: "PING 检测", url: "https://tool.chinaz.com/ping", hint: "全国节点延迟" },
  { label: "死链检测", url: "https://tool.chinaz.com/tools/links", hint: "站内死链排查" },
  { label: "关键词挖掘", url: "https://tool.chinaz.com/keywords", hint: "长尾词与搜索热度" },
] as const;
