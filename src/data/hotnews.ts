/**
 * 热点榜数据结构 + 离线兜底。
 * 在线数据由 /api/hotnews 提供（服务端拉百度热搜，5 分钟缓存）；
 * 接口不可达时返回空榜单，由组件显示「实时热榜暂不可用」，不再用示例文案冒充新闻。
 */
export type HotItem = {
  word: string;
  /** 站外原文链接；缺省时组件回落到站内搜索 */
  url?: string;
  /** 热度标记，例如「热搜第 3 位」 */
  hot?: string;
};

export type HotBoard = {
  id: string;
  label: string;
  /** true=外部接口实时数据；false=接口不可达时的空榜 */
  live: boolean;
  items: HotItem[];
};

export const HOT_FALLBACK: HotBoard[] = [{ id: "baidu", label: "百度热搜", live: false, items: [] }];
