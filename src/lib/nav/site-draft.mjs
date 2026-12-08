/**
 * 站点草稿的清洗与字段级闸门（T1-1）
 *
 * 抽成独立模块的原因：
 * - 导入脚本（scripts/import-nav-data.mjs）与单元测试要共用同一份规则，
 *   规则散落在脚本里只能靠「跑一次导入」验证，坏数据才会在线上暴露；
 * - 这里只做纯字符串判断，不碰数据库、不碰网络，可以直接被 node:test 覆盖。
 */

/** 名称清洗：ai-bot/jubt5 都存在「名称 ｜ 域名」的拼接，这里只保留名称主体。 */
export function cleanName(raw) {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim();
  const cut = name.split(/[｜|]/)[0].trim();
  return (cut || name).slice(0, 128);
}

/** 换源数据的 slug 必须是纯 ASCII 路由片段（小写字母/数字/连字符）。 */
const STRICT_SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * 字段级闸门：落库前逐条校验，不合格的条目进 rejects 台账而不是静默丢弃。
 * @param {{slug?: string, name?: string, url?: string, urlKey?: string}} draft
 * @param {{strictSlug?: boolean}} [options]
 *   strictSlug 用于换源数据（slug 必须是纯 ASCII 路由片段）；
 *   种子数据沿用旧 id，放宽到「无 .html / 空格 / 斜杠」。
 * @returns {string[]} 失败原因列表，空数组表示通过
 */
export function validateSiteDraft(draft, { strictSlug = false } = {}) {
  const reasons = [];
  const slug = String(draft.slug ?? "").trim();
  const name = String(draft.name ?? "").trim();
  const url = String(draft.url ?? "").trim();
  const urlKey = String(draft.urlKey ?? "").trim();

  if (!slug) reasons.push("slug 为空");
  else if (strictSlug && !STRICT_SLUG.test(slug)) reasons.push(`slug 非法（${slug}）`);
  else if (/\.html|[\s/]/.test(slug)) reasons.push(`slug 含 .html/空格/斜杠（${slug}）`);

  if (!name) reasons.push("name 为空");
  else if (name.length > 128) reasons.push("name 超长");

  if (!/^https?:\/\/[^/\s]+/i.test(url)) reasons.push("url 协议非法");
  else if (url.length > 1024) reasons.push("url 超长");

  if (!urlKey) reasons.push("urlKey 为空");
  else if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(\/[^\s]*)?$/i.test(urlKey)) {
    reasons.push(`urlKey 非法（${urlKey.slice(0, 60)}）`);
  }

  return reasons;
}
