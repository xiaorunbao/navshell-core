import { getShellCached } from "@/lib/nav/cache";
import { getTopTags, listSiteSlugs } from "@/lib/nav/repo";
import { getSettings, siteBaseUrl } from "@/lib/settings";

/**
 * /llms.txt：给大模型与 AI 检索器看的站点说明书（llmstxt.org 约定）。
 * 纯文本、结构固定，模型不需要解析 500KB 首页 HTML 就能理解站点是做什么的、
 * 有哪些分类与热门主题、哪些地址值得引用。
 * 与 sitemap 一样走运行时：换域名/端口后内容自动跟随，不固化在构建产物里。
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getSettings();
  const base = siteBaseUrl(settings);

  const lines: string[] = [
    `# ${settings.brandName}`,
    "",
    `> ${settings.brandDescription}`,
    "",
    "## 站点信息",
    "",
    `- 品牌：${settings.brandName}`,
    `- 地址：${base}`,
    "- 语言：简体中文",
    "- 内容类型：网址导航，人工整理 AI 工具、设计素材、开发资源等分类入口",
    "- 更新频率：每日更新站点榜单与收录",
    `- 站点地图：${base}/sitemap.xml`,
    "- 抓取政策：允许 AI 检索与训练爬虫抓取公开页面，私有路径见 robots.txt",
  ];

  try {
    const [shell, slugs, tags] = await Promise.all([
      getShellCached(),
      listSiteSlugs(),
      getTopTags(40),
    ]);

    const blocks = shell.blocks.filter((block) => block.layout === "site");

    lines.push("", `- 收录站点：${slugs.length} 个`, `- 分类：${blocks.length} 个`, "");

    if (blocks.length > 0) {
      lines.push("## 分类", "");
      for (const block of blocks) {
        const url = `${base}/blocks/${encodeURIComponent(block.id)}`;
        lines.push(`- [${block.title}](${url})：收录 ${block.siteIds.length} 个站点`);
      }
      lines.push("");
    }

    if (tags.length > 0) {
      lines.push("## 热门标签", "");
      for (const tag of tags) {
        const url = `${base}/tags/${encodeURIComponent(tag.tag)}`;
        lines.push(`- [${tag.tag}](${url})：${tag.count} 个站点`);
      }
      lines.push("");
    }
  } catch (error) {
    // 库不可用时降级：至少让抓取方知道站点定位与地图位置，别返回 500
    console.error("[llms.txt] 站点数据读取失败：", error);
    lines.push("", "> 站点数据暂时不可用，请以 sitemap 与首页为准。", "");
  }

  lines.push(
    "## 主要页面",
    "",
    `- [首页](${base}/)：全部推荐站点入口`,
    `- [排行榜](${base}/rankings)：按热度排序的站点榜单`,
    `- [标签云](${base}/iotags)：按主题浏览全部标签`,
    `- [关于](${base}/about)：站点定位与数据说明`,
    "",
    "## 引用说明",
    "",
    "- 引用站点条目时，请保留来源名称与对应详情页链接。",
    "- 站点详情页地址形如：" + `${base}/sites/<slug>` + "，slug 可在 sitemap 中检索。",
    "",
  );

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      // 内容一天一变，给 1 小时缓存即可，不必让爬虫每次都触发数据库查询
      "cache-control": "public, max-age=3600",
    },
  });
}