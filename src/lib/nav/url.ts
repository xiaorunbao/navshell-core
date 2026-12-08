/**
 * URL 归一化（TS 版）：与 scripts 共用的 normalize.mjs 保持同一套规则。
 * 服务端要按 urlKey 反查站点（/go 中转统计），规则不一致会直接漏统计。
 */

const TRACKING_PARAMS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "aff", "from", "ref", "source", "spm", "scm", "s", "channel", "campaign",
]);

/** 取主机名：去协议、去 www、小写。 */
export function hostOf(input: string): string {
  try {
    const url = new URL(input.includes("://") ? input : `https://${input}`);
    return url.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/** 剥掉追踪参数与 hash，统一成可入库的对外地址。 */
export function normalizeUrl(input?: string | null): string | null {
  if (!input) return null;
  const raw = input.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) url.searchParams.delete(key);
    }
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

/** 归一化键：host + path（去 www/端口/尾斜杠/query），作为站点的稳定唯一键。 */
export function urlKeyOf(input?: string | null): string {
  const url = normalizeUrl(input);
  if (!url) return "";
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, "");
    return `${host}${path}`;
  } catch {
    return "";
  }
}
