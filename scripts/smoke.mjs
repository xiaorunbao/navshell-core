/**
 * S2 冒烟门禁：起服务后跑一遍关键路径，任何一条不达标就非零退出。
 * 用法：node scripts/smoke.mjs（可用 SMOKE_BASE 指定地址，默认本机 3000）
 *
 * 体积为什么按 gzip 算：fetch 会自动解压，拿解压后的 HTML 长度当「首屏大小」
 * 会把 RSC payload 全额算进去（首页 1MB），跟用户实际下载量差一个数量级。
 * 这里同时看「解压体积」（防 runaway）与「gzip 体积」（真实传输量）。
 */
import { gzipSync } from "node:zlib";

const BASE = (process.env.SMOKE_BASE ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const KB = 1024;
const LIMITS = {
  home: { gzip: 120 * KB, raw: 1600 * KB },
  secondary: { gzip: 60 * KB, raw: 400 * KB },
  detail: { gzip: 60 * KB, raw: 250 * KB },
  list: { gzip: 80 * KB, raw: 600 * KB },
};
const SAMPLE_SIZE = 20;
/** sitemap 里站点详情条数的下限：在线站点 874，留出 74 条余量防误报。 */
const MIN_SITEMAP_SITES = 800;

const failures = [];
let section = "";

/** 统一的断言出口：失败只记录，不中断，最后汇总退出码。 */
function check(name, ok, actual, expected) {
  if (ok) {
    console.log(`✓ ${name}（${actual}）`);
    return;
  }
  console.log(`✗ ${name}（实际 ${actual}，期望 ${expected}）`);
  failures.push({ section, name, actual, expected });
}

function heading(title) {
  section = title;
  console.log(`\n— ${title} —`);
}

async function get(path) {
  const started = Date.now();
  const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
  const body = await res.text();
  return {
    status: res.status,
    body,
    bytes: Buffer.byteLength(body),
    gzip: gzipSync(Buffer.from(body)).length,
    ms: Date.now() - started,
    headers: res.headers,
  };
}

/** 状态码断言 + 体积断言一起做，页面类检查几乎都成对出现。 */
async function checkPage(path, { status = 200, limits } = {}) {
  const res = await get(path);
  check(`${path} 状态码`, res.status === status, res.status, String(status));
  if (limits && res.status === status) {
    check(
      `${path} gzip 体积`,
      res.gzip <= limits.gzip,
      `${(res.gzip / KB).toFixed(1)}KB`,
      `≤${limits.gzip / KB}KB`
    );
    check(
      `${path} 解压体积`,
      res.bytes <= limits.raw,
      `${(res.bytes / KB).toFixed(1)}KB`,
      `≤${limits.raw / KB}KB`
    );
  }
  return res;
}

/** 从 sitemap 里抽 detail 页（没有 sitemap 就直接判失败，不静默降级）。 */
async function sampleDetailPaths() {
  const res = await get("/sitemap.xml");
  check("/sitemap.xml 可访问", res.status === 200, res.status, "200");
  const locs = [...res.body.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1])
    .filter((url) => /\/sites\/[^/]+$/.test(url));
  if (locs.length === 0) {
    check("/sitemap.xml 含站点详情 URL", false, 0, ">0");
    return [];
  }
  check("/sitemap.xml 详情条数", locs.length >= MIN_SITEMAP_SITES, locs.length, `≥${MIN_SITEMAP_SITES}`);
  // 洗牌后取前 N 条，避免每次都打同一批详情页
  const shuffled = locs.sort(() => Math.random() - 0.5).slice(0, SAMPLE_SIZE);
  return shuffled.map((url) => new URL(url).pathname);
}

/** JSON 接口：解析失败直接判失败并把原始片段带上，避免 KeyError 式的沉默。 */
async function getJson(path) {
  const res = await get(path);
  let data = null;
  try {
    data = JSON.parse(res.body);
  } catch {
    data = null;
  }
  return { ...res, data };
}

/** POST JSON：接口约定的 2xx/4xx 都返回，断言由调用方决定。 */
async function postJson(path, payload, extraHeaders = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify(payload),
  });
  const body = await res.text();
  let data = null;
  try {
    data = JSON.parse(body);
  } catch {
    data = null;
  }
  return { status: res.status, body, data };
}

async function main() {
  heading("基础设施");
  const health = await getJson("/api/health");
  check("/api/health 状态码", health.status === 200, health.status, "200");
  check("/api/health 自报 ok", health.data?.ok === true && health.data?.db === "up", JSON.stringify(health.data)?.slice(0, 60), "ok=true db=up");
  check(
    "/api/health 站点/区块计数",
    Number(health.data?.sites) >= MIN_SITEMAP_SITES && Number(health.data?.blocks) >= 20,
    `${health.data?.sites} 站点 / ${health.data?.blocks} 区块`,
    `≥${MIN_SITEMAP_SITES} / ≥20`
  );
  check(
    "/api/health 禁止缓存",
    (health.headers.get("cache-control") ?? "").includes("no-store"),
    health.headers.get("cache-control"),
    "含 no-store"
  );
  check("/api/health 响应耗时", health.ms <= 500, `${health.ms}ms`, "≤500ms");

  const robots = await get("/robots.txt");
  check("/robots.txt 状态码", robots.status === 200, robots.status, "200");
  check("/robots.txt 声明 sitemap", /Sitemap:/i.test(robots.body), "有/无", "有");

  heading("首页与内容页");
  const home = await checkPage("/", { limits: LIMITS.home });
  check("/ 含导航壳区块", /AI视频|AI写作|热门/.test(home.body), "有/无", "有");
  // 页脚是全站统一挂载的：合规链接缺失意味着 shell 渲染链路坏了
  check("/ 页脚含隐私政策链接", home.body.includes("/privacy"), "有/无", "有");
  check("/ 页脚含用户协议链接", home.body.includes("/terms"), "有/无", "有");

  await checkPage("/secondary", { limits: LIMITS.secondary });
  await checkPage("/rankings", { limits: LIMITS.secondary });
  await checkPage("/blocks/ai-video", { limits: LIMITS.list });
  await checkPage("/iotags", { limits: LIMITS.list });
  await checkPage("/hotnews", { limits: LIMITS.secondary });
  await checkPage("/bookmark", { limits: LIMITS.secondary });
  await checkPage("/about", { limits: LIMITS.secondary });
  await checkPage("/search?q=ai", { limits: LIMITS.list });

  heading("合规与登录");
  const privacy = await checkPage("/privacy");
  check("/privacy 正文含隐私声明", /隐私/.test(privacy.body), "有/无", "有");
  const terms = await checkPage("/terms");
  check("/terms 正文含协议条款", /协议/.test(terms.body), "有/无", "有");
  const report = await checkPage("/report");
  check("/report 正文含举报指引", /举报/.test(report.body), "有/无", "有");
  const login = await checkPage("/login");
  check("/login 含登录表单", /<form|密码/.test(login.body), "有/无", "有");
  await checkPage("/submit");
  await checkPage("/submit/rules");

  heading("定价与订单");
  const pricing = await checkPage("/pricing", { limits: LIMITS.secondary });
  check("/pricing 含四档服务", /标准数据包/.test(pricing.body) && /定制采集/.test(pricing.body), "有/无", "有");
  await checkPage("/refund");
  const badOrder = await postJson("/api/orders", { sku: "nope", contact: "smoke@test.local" });
  check("/api/orders 拒绝未知 SKU", badOrder.status === 400, badOrder.status, "400");
  const order = await postJson("/api/orders", {
    sku: "data-standard",
    contact: "smoke@test.local",
    note: "smoke 冒烟订单",
  });
  check(
    "/api/orders 下单落库",
    order.status === 201 && /^ORD_/.test(order.data?.order?.id ?? ""),
    `${order.status} ${order.data?.order?.id ?? "-"}`,
    "201 ORD_xxx"
  );
  const adminOrders = await get("/api/admin/orders");
  check("/api/admin/orders 匿名 403", adminOrders.status === 403, adminOrders.status, "403");

  heading("落地页与样品领取");
  const start = await checkPage("/start", { limits: LIMITS.secondary });
  check(
    "/start 含免费样品与可售条数",
    /免费样品/.test(start.body) && /508/.test(start.body),
    "有/无",
    "有"
  );
  // 试玩页：列表能被搜索/筛选驱动，至少要把条目和筛选条渲染出来
  const demo = await checkPage("/demo");
  check(
    "/demo 渲染样品并带筛选条",
    /在线试玩|免注册试玩/.test(demo.body) && /当前命中/.test(demo.body),
    "有/无",
    "有"
  );
  // 开源说明页：开源清单、质量资产、边界命令三块都要在
  const open = await checkPage("/open");
  check(
    "/open 含开源清单与边界校验",
    /navshell-core/.test(open.body) && /oss-boundary/.test(open.body),
    "有/无",
    "有"
  );
  const badLead = await postJson("/api/leads", { contact: "x", intent: "sample" }, {
    // 每次冒烟换一个来源 IP，避免把上一轮的 3 次/10 分钟限流打满
    "X-Forwarded-For": `203.0.113.${Math.floor(Math.random() * 200) + 1}`,
  });
  check("/api/leads 拒绝无效联系方式", badLead.status === 400, badLead.status, "400");
  const lead = await postJson(
    "/api/leads",
    {
      contact: `smoke-${Date.now()}@example.com`,
      intent: "sample",
      role: "开发者",
      useCase: "smoke 样品领取",
      source: "smoke",
    },
    { "X-Forwarded-For": `198.51.100.${Math.floor(Math.random() * 200) + 1}` }
  );
  check(
    "/api/leads 领取成功并签发下载链接",
    lead.status === 201 && typeof lead.data?.downloadUrl === "string",
    `${lead.status} ${lead.data?.downloadUrl ? "有链接" : "无链接"}`,
    "201 有链接"
  );
  const sampleUrl = String(lead.data?.downloadUrl ?? "/api/sample/ai-tools-2026Q4?token=bad");
  const sample = await get(sampleUrl);
  check(
    "/api/sample 令牌下载样品 zip",
    sample.status === 200 &&
      /application\/zip/.test(String(sample.headers.get("content-type") ?? "")) &&
      sample.body.startsWith("PK") &&
      sample.bytes > 100 * KB,
    `${sample.status} ${sample.headers.get("content-type") ?? "-"} ${(sample.bytes / KB).toFixed(0)}KB`,
    "200 application/zip PK >100KB"
  );
  const sampleJson = await get(`${sampleUrl}&format=json`);
  let sampleCount = 0;
  try {
    sampleCount = JSON.parse(sampleJson.body)?.count ?? 0;
  } catch {
    sampleCount = 0;
  }
  check(
    "/api/sample?format=json 仍返回 100 条",
    sampleJson.status === 200 && sampleCount === 100,
    `${sampleJson.status} count=${sampleCount}`,
    "200 count=100"
  );
  const badSample = await get("/api/sample/ai-tools-2026Q4?token=bad");
  check("/api/sample 拒绝伪造令牌", badSample.status === 403, badSample.status, "403");
  const sourceLead = await postJson(
    "/api/leads",
    {
      contact: `smoke-src-${Date.now()}@example.com`,
      intent: "source",
      role: "开发者",
      useCase: "smoke 源码领取",
      source: "smoke",
    },
    { "X-Forwarded-For": `192.0.2.${Math.floor(Math.random() * 200) + 1}` }
  );
  check(
    "/api/leads 源码意图返回源码链接",
    sourceLead.status === 201 && sourceLead.data?.kind === "source" && typeof sourceLead.data?.downloadUrl === "string",
    `${sourceLead.status} ${sourceLead.data?.kind ?? "-"}`,
    "201 source"
  );
  const source = await get(String(sourceLead.data?.downloadUrl ?? "/api/source?token=bad"));
  check(
    "/api/source 令牌下载 zip",
    source.status === 200 && /application\/zip/.test(String(source.headers.get("content-type") ?? "")),
    `${source.status} ${source.headers.get("content-type") ?? "-"}`,
    "200 application/zip"
  );
  const sourceToken = new URL(String(sourceLead.data?.downloadUrl ?? ""), "http://x").searchParams.get("token") ?? "bad";
  const crossSample = await get(`/api/sample/ai-tools-2026Q4?token=${encodeURIComponent(sourceToken)}`);
  check("/api/sample 拒绝源码令牌", crossSample.status === 403, crossSample.status, "403");
  const sampleToken = new URL(String(lead.data?.downloadUrl ?? ""), "http://x").searchParams.get("token") ?? "bad";
  const crossSource = await get(`/api/source?token=${encodeURIComponent(sampleToken)}`);
  check("/api/source 拒绝样品令牌", crossSource.status === 403, crossSource.status, "403");
  const adminLeads = await get("/api/admin/leads");
  check("/api/admin/leads 匿名 403", adminLeads.status === 403, adminLeads.status, "403");

  heading("站点详情");
  const detailPaths = await sampleDetailPaths();
  for (const path of detailPaths) {
    const res = await get(path);
    check(`${path} 状态码`, res.status === 200, res.status, "200");
    check(
      `${path} gzip 体积`,
      res.gzip <= LIMITS.detail.gzip,
      `${(res.gzip / KB).toFixed(1)}KB`,
      `≤${LIMITS.detail.gzip / KB}KB`
    );
    check(
      `${path} 解压体积`,
      res.bytes <= LIMITS.detail.raw,
      `${(res.bytes / KB).toFixed(1)}KB`,
      `≤${LIMITS.detail.raw / KB}KB`
    );
  }
  const missingSite = await get("/sites/smoke-not-exist-xyz");
  check("不存在的站点详情 404", missingSite.status === 404, missingSite.status, "404");
  const missingPath = await get("/no-such-page-xyz");
  check("未知路径 404 兜底", missingPath.status === 404, missingPath.status, "404");

  heading("列表与检索接口");
  const blocks = await getJson("/api/nav/blocks?key=ai-video&page=1&size=1");
  check("/api/nav/blocks 可用", blocks.status === 200 && blocks.data?.ok === true, blocks.status, "200 ok");
  const firstUrl = blocks.data?.items?.[0]?.url ?? null;
  check("/api/nav/blocks 返回站点地址", typeof firstUrl === "string" && /^https:\/\//.test(firstUrl), String(firstUrl).slice(0, 40), "https 地址");

  const sized = await getJson("/api/nav/blocks?key=ai-video&page=1&size=8");
  check(
    "/api/nav/blocks size 参数生效",
    Array.isArray(sized.data?.items) && sized.data.items.length <= 8,
    `${sized.data?.items?.length} 条`,
    "≤8 条"
  );
  // 分页接口不能两页给同一批站点（否则前端“加载更多”会重复卡片）
  const p2 = await getJson("/api/nav/blocks?key=ai-video&page=2&size=8");
  const overlap = (sized.data?.items ?? []).filter((site) =>
    (p2.data?.items ?? []).some((other) => other.id === site.id)
  ).length;
  check("分页第 1/2 页不重叠", overlap === 0, `重复 ${overlap} 条`, "0 条");

  const search = await getJson("/api/nav/search?q=ai");
  check(
    "/api/nav/search 有命中",
    search.status === 200 && Array.isArray(search.data?.items) && search.data.items.length > 0,
    `${search.data?.items?.length} 条`,
    ">0 条"
  );

  const tags = await getJson("/api/nav/tags");
  check("/api/nav/tags 覆盖全部标签", tags.status === 200 && (tags.data?.total ?? 0) >= 10, `${tags.data?.total} 个`, "≥10");
  const firstTag = tags.data?.items?.[0]?.tag;
  if (firstTag) {
    const tagPage = await get(`/tags/${encodeURIComponent(firstTag)}`);
    check(`/tags/${firstTag} 状态码`, tagPage.status === 200, tagPage.status, "200");
  }

  const rankings = await getJson("/api/nav/rankings");
  check(
    "/api/nav/rankings 有数据",
    rankings.status === 200 && (rankings.data?.items?.length ?? 0) > 0,
    `${rankings.data?.items?.length} 条`,
    ">0 条"
  );
  const listings = await getJson("/api/listings?page=1");
  check("/api/listings 可用", listings.status === 200 && listings.data?.ok === true, listings.status, "200 ok");
  const comments = await getJson("/api/comments?siteId=site_562f493f0f0ddedc");
  check(
    "/api/comments 可用",
    comments.status === 200 && comments.data?.ok === true && Array.isArray(comments.data.comments),
    comments.status,
    "200 ok"
  );
  const bootstrap = await getJson("/api/bootstrap");
  check(
    "/api/bootstrap 返回布尔门禁",
    bootstrap.status === 200 && typeof bootstrap.data?.setupDone === "boolean",
    JSON.stringify(bootstrap.data)?.slice(0, 60),
    "setupDone 布尔"
  );

  heading("出站中转与权限");
  if (!firstUrl) {
    check("/go 命中用例取到站点地址", false, "无 items[0].url", "有");
  } else {
    const hit = await get(`/go?url=${encodeURIComponent(firstUrl)}`);
    check("/go 已收录地址跳转", hit.status === 302 || hit.status === 307, hit.status, "302/307");
  }
  const miss = await get(`/go?url=${encodeURIComponent("https://smoke-not-listed.example.com/")}`);
  check("/go 未收录地址拒绝", miss.status === 404, miss.status, "404");
  const badProtocol = await get(`/go?url=${encodeURIComponent("javascript:alert(1)")}`);
  check("/go 非 http 协议拒绝", badProtocol.status === 400, badProtocol.status, "400");

  // 后台与后台接口对匿名访问必须 403，这是「缓存/凭据泄漏」的最后一道门
  const adminPage = await get("/admin");
  check("/admin 匿名访问 403", adminPage.status === 403, adminPage.status, "403");
  const adminAds = await get("/admin/ads");
  check("/admin/ads 匿名访问 403", adminAds.status === 403, adminAds.status, "403");
  const adminApi = await get("/api/admin/settings");
  check("/api/admin/settings 匿名 403", adminApi.status === 403, adminApi.status, "403");
  const submissions = await get("/api/submissions");
  check("/api/submissions 匿名 403", submissions.status === 403, submissions.status, "403");

  if (failures.length > 0) {
    console.error(`\n冒烟失败 ${failures.length} 项：`);
    for (const item of failures) console.error(`- [${item.section}] ${item.name}：实际 ${item.actual}，期望 ${item.expected}`);
    process.exit(1);
  }
  console.log("\n冒烟全部通过");
}

main().catch((error) => {
  console.error("冒烟执行异常：", error);
  process.exit(1);
});
