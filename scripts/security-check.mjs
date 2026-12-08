/**
 * 安全自检（只做无副作用探测，不写库）：
 *   node scripts/security-check.mjs
 *   SECURITY_BASE=http://127.0.0.1:8080 node scripts/security-check.mjs
 *
 * 覆盖：安全响应头、后台未授权、敏感文件暴露、开放重定向、SQL 注入探针、
 * 下载令牌、路径穿越、Host 伪造（SSRF 面）。任何 FAIL 非零退出，可直接进 CI。
 */
const BASE = (process.env.SECURITY_BASE ?? "http://127.0.0.1:8080").replace(/\/$/, "");

let failures = 0;
function check(name, ok, detail = "") {
  if (ok) {
    console.log(`✓ ${name}${detail ? `（${detail}）` : ""}`);
  } else {
    failures += 1;
    console.log(`✗ ${name}${detail ? `（${detail}）` : ""}`);
  }
}

async function request(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, { redirect: "manual", ...init });
  const body = await res.text();
  return { status: res.status, headers: res.headers, body };
}

function hasHeader(headers, name) {
  return Boolean(headers.get(name)?.trim());
}

console.log(`\n安全自检目标：${BASE}\n`);

// 1) 响应头
const home = await request("/");
check("首页可访问", home.status === 200, `status=${home.status}`);
check("Content-Security-Policy", hasHeader(home.headers, "content-security-policy"));
check("X-Frame-Options", hasHeader(home.headers, "x-frame-options"));
check("X-Content-Type-Options", home.headers.get("x-content-type-options") === "nosniff");
check("Referrer-Policy", hasHeader(home.headers, "referrer-policy"));
check("Permissions-Policy", hasHeader(home.headers, "permissions-policy"));
check("不暴露 X-Powered-By", !hasHeader(home.headers, "x-powered-by"));

// 2) 后台与敏感文件
for (const path of [
  "/admin",
  "/api/admin/orders",
  "/api/admin/sites/export",
  "/api/submissions?mine=0",
]) {
  const res = await request(path);
  check(`未登录访问 ${path} 被拒`, res.status === 403, `status=${res.status}`);
}

for (const path of [
  "/.env",
  "/.git/HEAD",
  "/data/downloads/nav-shell-src.zip",
  "/data/samples/ai-tools-2026Q4-sample.json",
  "/packages/ai-tools-2026Q4/meta.json",
  "/docs/落地计划-免费壳与数据订阅.md",
]) {
  const res = await request(path);
  check(`敏感路径不可直取 ${path}`, res.status === 404, `status=${res.status}`);
}

// 3) 跳转白名单
for (const [query, expected] of [
  ["https://evil.example", 404],
  ["javascript:alert(1)", 400],
  ["//evil.example", 400],
  ["/%2f%2fevil.example", 400],
]) {
  const res = await request(`/go?url=${encodeURIComponent(query)}`);
  check(`出站跳转拦截 ${query}`, res.status === expected, `status=${res.status}`);
}

// 4) SQL 注入与参数边界
const sqli = await request("/api/nav/search?q=%27%20OR%201%3D1%20--&size=1");
const sqliJson = JSON.parse(sqli.body || "{}");
check("SQL 注入探针不报错且不放大结果", sqli.status === 200 && sqliJson.total === 0, `status=${sqli.status} total=${sqliJson.total}`);
check("搜索 size 下界", (await request("/api/nav/search?tag=x&size=0")).status === 400);
check("搜索 size 上界", (await request("/api/nav/search?tag=x&size=999")).status === 400);

// 5) 下载令牌与路径穿越
check("源码下载令牌无效被拒", (await request("/api/source?token=invalid")).status === 403);
check("样品令牌无效被拒", (await request("/api/sample/ai-tools-2026Q4?token=invalid")).status === 403);
const traversal = await request("/api/sample/../../../../etc/passwd");
check("样品路径穿越被拒", traversal.status === 404, `status=${traversal.status}`);

// 6) Host 伪造：middleware 不再用 Host 拼内部请求，页面仍应正常
const weirdHost = await request("/", { headers: { host: "169.254.169.254" } });
check("Host 伪造不回显/不宕机", weirdHost.status === 200, `status=${weirdHost.status}`);

// 7) 初始化向导不可被陌生人直接打开（已完成站点会跳走）
const setup = await request("/setup");
check(
  "已完成站点 /setup 不可重跑",
  [307, 308].includes(setup.status) || setup.status === 404,
  `status=${setup.status}`
);

// 8) 登录页不出现公开默认口令
const login = await request("/login");
check("登录页不出现 demo1234", !login.body.includes("demo1234"));

console.log(`\n${failures === 0 ? "全部通过" : `失败 ${failures} 项`}`);
process.exit(failures === 0 ? 0 : 1);
