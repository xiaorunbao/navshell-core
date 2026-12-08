import type { MetadataRoute } from "next";
import { getSettings, siteBaseUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * robots 跟着站点根地址走：私有化部署换域名后，sitemap 链接不会指向开发机的 localhost。
 * 中转页 /go 与接口目录不让爬，避免把 302 跳转页当内容收录。
 * 必须声明 revalidate：否则会在构建期固化成 build arg 里的 APP_URL，
 * 测试期只有 8443 可达时会给出一个打不开的 443 sitemap 地址。
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSettings();
  const base = siteBaseUrl(settings);

  // 私有路径：中转页、接口、后台、站内搜索与个人页，一律不抓
  const privatePaths = ["/go", "/api/", "/admin/", "/setup", "/search", "/user", "/bookmark"];

  // AI 检索/训练爬虫单独声明 Allow：不少 AI 抓取方只认自己的 UA 段，
  // 只写 `*` 时会把「是否允许」留给实现方猜测，显式列出可减少误判为不可抓。
  // 想禁止模型训练而只允许检索引用时，把 GPTBot / CCBot / Google-Extended 移出本列表即可。
  const aiAgents = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-SearchBot",
    "Claude-User",
    "PerplexityBot",
    "Perplexity-User",
    "Google-Extended",
    "Applebot-Extended",
    "Bytespider",
    "CCBot",
    "meta-externalagent",
    "Amazonbot",
    "YouBot",
    "PanguBot",
  ];

  return {
    rules: [
      { userAgent: aiAgents, allow: "/", disallow: privatePaths },
      { userAgent: "*", allow: "/", disallow: privatePaths },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
