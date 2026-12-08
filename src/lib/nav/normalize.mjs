/**
 * URL 归一化 / slug 生成（单一实现，导入脚本与运行时共用）
 *
 * 为什么要共用：`/go` 中转靠归一化后的 urlKey 反查站点，如果导入脚本与运行时各写一套规则，
 * 就会出现「库里有记录、点击统计却匹配不到」的静默漏统。这里用纯 JS + JSDoc，
 * 让 scripts/*.mjs 与 src/lib/nav/*.ts 都能 import 同一份文件。
 */

/** 明确要剥掉的追踪参数（大小写不敏感）；utm_ 前缀另行处理。 */
const TRACKING_KEYS = new Set([
  "aff",
  "aff_id",
  "aff_from",
  "from",
  "ref",
  "ref_src",
  "source",
  "_source",
  "spm",
  "scm",
  "s",
  "channel",
  "campaign",
]);

/** 去掉 query 里的推广 / 追踪参数，返回排序后的 URLSearchParams（保证同一地址稳定可比）。 */
export function stripTracking(search) {
  const params = new URLSearchParams(search ?? "");
  for (const key of [...params.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith("utm_") || TRACKING_KEYS.has(lower)) params.delete(key);
  }
  params.sort();
  return params;
}

/**
 * 归一化对外地址：小写 host、去 www、去默认端口、去 hash、剥追踪参数、去尾斜杠。
 * @param {string} raw
 * @returns {string | null} 非法或非 http(s) 返回 null
 */
export function normalizeUrl(raw) {
  if (!raw) return null;
  try {
    const url = new URL(String(raw).trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    // 默认端口去掉，避免 https://x.com:443 与 https://x.com 被当成两个站点
    if (
      (url.protocol === "http:" && url.port === "80") ||
      (url.protocol === "https:" && url.port === "443")
    ) {
      url.port = "";
    }
    url.hash = "";
    url.search = stripTracking(url.search).toString();
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return url.toString().replace(/\?$/, "");
  } catch {
    return null;
  }
}

/**
 * 去重键：host + path，不含 query。用于「同一工具的推广链接与官网链接视为同一条」。
 * @param {string} raw
 * @returns {string} 无法解析时退化为小写原文
 */
export function urlKeyOf(raw) {
  const normalized = normalizeUrl(raw);
  if (!normalized) return String(raw ?? "").trim().toLowerCase();
  try {
    const url = new URL(normalized);
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.hostname}${path}`;
  } catch {
    return normalized.toLowerCase();
  }
}

/** 取域名（去 www），用于详情页面包屑与 host 兜底匹配。 */
export function hostOf(raw) {
  try {
    return new URL(String(raw)).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * 生成 URL 友好 slug：优先用 ASCII 名称，中文名回退到域名。
 * @param {string} name
 * @param {string} [host]
 * @returns {string}
 */
export function slugify(name, host = "") {
  const fromName = String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const base = fromName || String(host ?? "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (base || "site").slice(0, 60);
}

/**
 * 在已用集合内保证 slug 唯一：冲突时追加 -2 / -3。
 * @param {string} base
 * @param {Set<string>} used 会被就地写入
 * @returns {string}
 */
export function uniqueSlug(base, used) {
  let slug = base;
  let i = 2;
  while (used.has(slug)) slug = `${base}-${i++}`;
  used.add(slug);
  return slug;
}

/** 把 "2.1K" / "1.2W" / "686" 这类展示计数转成整数（与 UI 的 parseCount 同源规则）。 */
export function parseCount(value) {
  if (value === null || value === undefined) return 0;
  const raw = String(value).trim().toUpperCase().replace(/[,，\s]/g, "");
  if (!raw || raw === "0") return 0;
  const num = Number.parseFloat(raw);
  if (Number.isNaN(num)) return 0;
  if (raw.endsWith("K")) return Math.round(num * 1000);
  if (raw.endsWith("W")) return Math.round(num * 10000);
  return Math.round(num);
}
