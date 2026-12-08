import "server-only";
import type { HotBoard, HotItem } from "@/data/hotnews";

/** 百度热榜：已实测可直连（微博/知乎/第三方聚合在本机均 403/401/不可达，故只接这一家）。 */
const BAIDU_BOARD = "https://top.baidu.com/api/board?platform=wise&tab=realtime";

type BaiduEntry = {
  word?: string;
  url?: string;
  /** 热度指数字符串，常见 "0" 表示暂无 */
  hotTag?: string;
  /** 结构体（含 dark/day/night 文案），不能直接 trim */
  labelTag?: unknown;
  /** 标签文案，如「热议」「新」 */
  labelTagName?: string;
};

type BaiduPayload = {
  data?: {
    cards?: { content?: { content?: BaiduEntry[] }[] }[];
  };
};

function toItem(entry: BaiduEntry): HotItem | null {
  const word = entry.word?.trim();
  if (!word) return null;
  // hotTag 经常是 "0"（表示暂无指数），这种别原样挂在条目右侧当热度
  const hotTag = entry.hotTag?.trim();
  const label = entry.labelTagName?.trim();
  const hot = label || (hotTag && hotTag !== "0" ? hotTag : undefined);
  return {
    word,
    url: entry.url || undefined,
    hot,
  };
}

/** 服务端拉一次百度热搜，失败返回 live=false 的空榜，绝不回填假新闻。 */
export async function getHotBoards(): Promise<HotBoard[]> {
  try {
    const res = await fetch(BAIDU_BOARD, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
        Referer: "https://top.baidu.com/board?tab=realtime",
      },
      // 不用 Next 的 fetch 缓存：容器里 Data Cache 曾报 EACCES 且失败被吞，
      // 这里直接取实时数据，由路由的 Cache-Control 做 5 分钟边缘缓存
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`baidu ${res.status}`);

    const payload = (await res.json()) as BaiduPayload;
    const entries = payload.data?.cards?.[0]?.content?.[0]?.content ?? [];
    const items = entries.map(toItem).filter(Boolean) as HotItem[];
    if (!items.length) throw new Error("baidu empty");

    return [{ id: "baidu", label: "百度热搜", live: true, items: items.slice(0, 30) }];
  } catch (error) {
    console.error("[hotnews] 拉取百度热搜失败", error);
    return [{ id: "baidu", label: "百度热搜", live: false, items: [] }];
  }
}
