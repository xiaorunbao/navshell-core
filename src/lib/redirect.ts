/**
 * 登录/回跳路径净化：只允许同源相对路径，防止登录页变成开放重定向。
 * 单独放纯模块，便于单测覆盖编码绕过（/%2f%2fevil）。
 */
export function safeRedirectPath(value: string | null | undefined) {
  if (!value) return "/";
  const raw = value.trim();
  if (!raw || raw.length > 512) return "/";
  // 控制字符与反斜杠：部分浏览器会把 \ 当路径分隔符，直接拒绝
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return "/";
  // 编码绕过：/%2f%2fevil 这类值解码后才是 //evil，必须按解码后的形态再查一次
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return "/";
  }
  if (/[\u0000-\u001f\u007f\\]/.test(decoded)) return "/";
  if (
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    decoded.startsWith("//") ||
    decoded.startsWith("/\\")
  ) {
    return "/";
  }
  if (raw.startsWith("/login") || decoded.startsWith("/login")) return "/";
  return raw;
}
