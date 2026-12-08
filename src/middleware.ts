import { NextResponse, type NextRequest } from "next/server";
import redirects from "@/data/nav-redirects.json";
import { checkLicense, type BootstrapState } from "@/lib/license";

/** 仍能直接命中库内站点的旧 slug（生成脚本输出），这些请求不做跳转。 */
const LIVE_SLUGS = new Set<string>(redirects.live ?? []);
const ITEMS = redirects.items as Record<string, { to: string; reason: string }>;

/**
 * 引导状态读取：固定走本机内部地址，不拿请求的 Host 拼 URL。
 * 否则攻击者伪造 Host 就能让服务端去请求任意地址（SSRF）。
 */
const INTERNAL_ORIGIN = (
  process.env.NAV_INTERNAL_ORIGIN ?? `http://127.0.0.1:${process.env.PORT ?? "3000"}`
).replace(/\/$/, "");

/** 初始化向导的一次性口令；公网部署没配就只允许本机访问 /setup。 */
const SETUP_TOKEN = process.env.NAV_SETUP_TOKEN?.trim() ?? "";
const WEAK_SETUP_TOKENS = new Set(["replace-with-32-byte-random", "change-me", "setup-token"]);
const SETUP_TOKEN_OK = SETUP_TOKEN.length >= 16 && !WEAK_SETUP_TOKENS.has(SETUP_TOKEN);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const LOOPBACK_IPS = new Set(["127.0.0.1", "::1"]);

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

/** 常量时间比较：避免按字符提前返回泄露口令前缀。 */
function tokenMatches(provided: string | null) {
  if (!SETUP_TOKEN) return true;
  if (!provided || provided.length !== SETUP_TOKEN.length) return false;
  let mismatch = 0;
  for (let i = 0; i < SETUP_TOKEN.length; i += 1) {
    mismatch |= provided.charCodeAt(i) ^ SETUP_TOKEN.charCodeAt(i);
  }
  return mismatch === 0;
}

function setupAllowed(request: NextRequest) {
  // 配置了 token 就只认 token；模板占位符/过短 token 一律视为未配置好，直接拒绝
  if (SETUP_TOKEN) return SETUP_TOKEN_OK && tokenMatches(request.nextUrl.searchParams.get("token"));

  // 不能只信 Host：攻击者可以伪造 Host: localhost 骗过本机判定。
  // 反向代理会覆盖 X-Real-IP，用它判断「请求是否真的来自本机」更可靠。
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return LOOPBACK_IPS.has(realIp);

  // 直连（没有代理头）时才看 Host；生产 web 端口不对外发布，正常走不到这里。
  const hostHeader = (request.headers.get("host") ?? "").toLowerCase();
  const hostname = hostHeader.startsWith("[")
    ? hostHeader.slice(1, hostHeader.indexOf("]") === -1 ? undefined : hostHeader.indexOf("]"))
    : hostHeader.split(":")[0];
  return LOCAL_HOSTS.has(hostname);
}

async function loadBootstrapState(): Promise<BootstrapState | null> {
  try {
    const res = await fetch(`${INTERNAL_ORIGIN}/api/bootstrap`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as BootstrapState;
  } catch {
    return null;
  }
}

/** License 拦截占位页：独立 HTML，不依赖站点渲染链路（配置坏掉也能正常提示）。 */
function licenseBlockedPage(domain: string): NextResponse {
  const safeDomain = escapeHtml(domain);
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>授权校验未通过</title>
<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f7f7f8;color:#333}
.card{max-width:460px;background:#fff;border-radius:12px;padding:32px;box-shadow:0 2px 12px rgba(0,0,0,.06);text-align:center}
h1{font-size:18px;margin:0 0 12px}p{font-size:13px;line-height:1.7;color:#888;margin:0}</style></head>
<body><div class="card"><h1>授权校验未通过</h1>
<p>当前访问域名未在授权范围内（授权域名：${safeDomain}）。<br>请使用授权域名访问，或联系服务商更新授权配置。</p></div></body></html>`;
  return new NextResponse(html, {
    status: 403,
    headers: { "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * 全站 middleware：
 * 1. 旧详情页 301（/sites/<slug>.html → 新地址）；
 * 2. 初始化门禁：setup 未完成时把页面请求都引到 /setup（已完成则禁止重跑向导）；
 * 3. License 门禁：配置了授权域名时，非白名单 host 直接给 403 占位页。
 * 门禁数据来自 /api/bootstrap（getSettings 60 秒缓存），保证页面本身仍走 ISR 静态化。
 */
export async function middleware(request: NextRequest) {
  // —— 1) 旧 `.html` 地址 301 到无后缀规范地址 ——
  // 同一详情页只保留一个可访问 URL：canonical、sitemap、站内链接统一走 /sites/<slug>。
  const match = request.nextUrl.pathname.match(/^\/sites\/([^/]+)\.html$/i);
  if (match) {
    let slug = match[1];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // 解码失败按原样处理，继续走下面的 301
    }
    // 旧 slug 有明确映射的，先跳到映射目标，省一次 301
    const item = ITEMS[slug];
    if (!LIVE_SLUGS.has(slug) && item) {
      return NextResponse.redirect(new URL(item.to, request.url), 301);
    }
    const canonical = new URL(`/sites/${encodeURIComponent(slug)}`, request.url);
    canonical.search = request.nextUrl.search;
    return NextResponse.redirect(canonical, 301);
  }

  // —— 2) setup / license 门禁 ——
  const state = await loadBootstrapState();
  if (state) {
    const licenseDomain = (state.licenseDomain ?? "").trim();
    if (licenseDomain) {
      const { blocked, domain } = checkLicense(request.headers.get("host"), licenseDomain);
      if (blocked) return licenseBlockedPage(domain);
    }

    const { pathname } = request.nextUrl;
    if (!state.setupDone) {
      // 初始化未完成：所有页面请求先去 /setup；没有有效口令时直接 403，避免公网被抢先初始化
      if (pathname !== "/setup") {
        const target = new URL("/setup", request.url);
        const token = request.nextUrl.searchParams.get("token");
        if (token) target.searchParams.set("token", token);
        return NextResponse.redirect(target);
      }
      if (SETUP_TOKEN && !SETUP_TOKEN_OK) {
        return new NextResponse("初始化向导已禁用：NAV_SETUP_TOKEN 过短或仍是示例值，请换成 16 位以上随机串", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
      if (!setupAllowed(request)) {
        return new NextResponse("初始化向导未授权：请通过带 token 的地址访问 /setup", {
          status: 403,
          headers: { "content-type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
    } else if (pathname === "/setup") {
      // 已初始化：不允许重跑向导覆盖配置
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // 页面路径全量进入门禁；api / 静态资源 / _next / 给爬虫看的纯文本端点排除
  // （/api/bootstrap 自身不能走 middleware，否则自调用死循环；
  //  /llms.txt 面向 AI 抓取方，不该被初始化门禁 307 到 /setup）
  matcher: [
    "/((?!api|_next|favicon\\.ico|robots\\.txt|sitemap\\.xml|llms\\.txt|manifest).*)",
  ],
};
