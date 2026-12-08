/**
 * 客户端 IP 提取：只信任反向代理写入的 `x-real-ip`。
 *
 * 为什么不取 `x-forwarded-for` 的第一段：nginx/Caddy 默认会把客户端自带的
 * XFF 追加到末尾，第一段完全由请求方控制；用它做限流键，攻击者每次换一个
 * 伪造 IP 就能绕过登录/领取限流。这里优先 `x-real-ip`（代理会覆盖），
 * 没有代理头时才取 XFF 的最后一段，并限制长度，避免异常头撑爆日志/限流 Map。
 */
export type HeaderReader = {
  get(name: string): string | null;
};

const MAX_IP_LENGTH = 64;

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_IP_LENGTH);
}

export function clientIpFromHeaders(headers: HeaderReader): string | null {
  const realIp = clean(headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwarded = headers.get("x-forwarded-for");
  if (!forwarded) return null;

  // 代理追加模式下，最后一段才是离本站最近的一跳；没有可信代理时仍可能被伪造，
  // 但至少不会把第一段（完全由客户端控制）当成真实 IP。
  const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
  return clean(parts[parts.length - 1]);
}
