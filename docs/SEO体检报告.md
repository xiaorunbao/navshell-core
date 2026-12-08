# NavShell 站 SEO 体检报告（线上版）

检测时间：2026-12-03　检测对象：`https://autonav.de5.net:8443`（线上生产环境，首页 200，TTFB ≈ 200 ms，HTML 953 KB / gzip ≈ 94 KB）

与上一版（本地 8080 实例）的差异：站点根地址已正确配置，robots.txt 与 sitemap 输出的都是 `https://autonav.de5.net:8443`，localhost 问题已消失。**其余问题在线上仍然存在，并新增一条端口层面的问题。**

## 一、结论

线上能访问了，但 SEO 地基还有三处必须修：

1. **站点跑在 8443 非标准端口，443 未开放**——收录效率打折，且以后换端口等于全站 URL 重来。
2. **同一详情页有三份地址**：`/sites/x`、`/sites/x.html`（200）、`/sites/x/`（308），canonical 指向 `.html` 版本，与 sitemap 的无后缀版本互相冲突。
3. **1476 个详情页是孤岛**：首页和所有列表页指向 `/sites/*` 的内链数为 0，爬虫只能靠 sitemap。

## 二、线上实测

| 项目 | 结果 |
|---|---|
| 首页 | 200，953 KB（gzip 94 KB），225 `<img>`，24 图片 preload，19 JS chunk |
| 首页内链 | `/go` 216、`/blocks` 17、`/sites/` **0** |
| 详情页 `/sites/khroma` | title 40 字、desc 9 字、canonical `.../sites/khroma.html`、JSON-LD 0 |
| 重复地址 | `/sites/khroma.html` 200、`/sites/khroma/` 308 → 无后缀 |
| `/rankings` | title/desc 与首页完全相同，h1「网址热度日榜」 |
| `/secondary`、`/iotags` | 同上，title 复用首页 |
| `/blocks/ai-coding` | title「AI编程工具 · 全部站点」尚可，desc 复用首页、无品牌后缀、无 canonical |
| `/tags/AI编程工具` | 有独立 title/desc（做得最好的一类页），但无 canonical、无 JSON-LD，h1 带 `#` |
| 首页 | canonical 缺失；h1「发现值得收藏的好网站」不含「导航站/网址导航」 |
| og / twitter | 全站 og 3/5（缺 `og:image`、`og:url`），twitter 2/3 |
| robots.txt | 输出正确域名；`/go`、`/api/`、`/admin/`、`/setup` 已 Disallow；缺 `/search` |
| sitemap | 1480 条 = 1476 站点 + 4 静态页；缺 blocks / tags / articles / books / pricing / about / terms；静态页无 lastmod |
| 索引策略 | `/search?q=ai`、`/user`、`/bookmark` 均无 robots meta |
| 端口 | 443 连接失败，仅 8443 可用；响应头带 `HSTS includeSubDomains` |
| 其他 | `/404test` 正常 404；CSP、nosniff、Referrer-Policy 齐全；`Cache-Control: s-maxage=60` |

## 三、待优化项与解决方案

### P0 止血

**P0-1 非标准端口 8443，443 不通**
- 影响：搜索引擎对非 80/443 端口抓取更保守；用户输入域名不带端口打不开；将来迁移到 443 时，sitemap/canonical 里 1480 条 URL 全部作废，必须靠 301 过渡数月。
- 处理：
  1. 安全组放行 443，Caddy 增加 443 站点（证书已能用，说明签发链路是通的）；
  2. 后台 `site.url` 一次性改为 `https://autonav.de5.net`；
  3. 8443 保留 301 到 443，至少保留 6 个月；
  4. 迁移当天重新提交 sitemap，并在百度/必应站长做「改版/换域名」申报（如支持）。

**P0-2 详情页三份 URL + canonical 指向旧地址**
- 证据：`sitePath()` 固定拼 `.html`；`/sites/khroma.html` 实测 200；sitemap 用无后缀。
- 影响：canonical 与 sitemap 冲突、索引分裂、权重稀释。
- 处理：
  1. `src/lib/site.ts:86` `sitePath` 去掉 `.html`；
  2. `src/middleware.ts:98` 把 `*.html` 一律 301 到无后缀（取消 `LIVE_SLUGS` 放行 200）；
  3. 检查 `site-card.tsx`、`site-detail-view.tsx`、相关推荐处所有 `sitePath()` 调用，改完统一生效。

**P0-3 详情页孤岛（内链为 0）**
- 证据：首页 `/sites/` 链接 0，`/blocks/ai-coding` 0，`/rankings` 0；详情页自身有 10 条相关推荐。
- 影响：1476 个长尾页抓取优先级最低，站内权重传不进去。
- 处理：
  1. 站点卡片标题包真实 `<a href={sitePath(slug)}>`（弹层交互保留，但 DOM 里必须有可爬 href）；
  2. 区块页输出该区块站点列表（每页 30–60 条链接）；
  3. 详情页相关推荐扩到 16–20 条。

### P1 结构优化

**P1-1 列表页标题复用首页**
- 涉及：`/rankings`、`/secondary`、`/iotags`；`/blocks/[key]` 的 desc 也复用首页。
- 处理：各页加 `generateMetadata`，title 用「主题 · NavShell」，desc 写清该页覆盖范围（如「AI 编程工具类 128 个站点，含 IDE、代码助手、Agent 框架」），并输出 canonical。

**P1-2 全站零结构化数据**
- 处理：根布局 `WebSite` + `SearchAction`（`/search?q={query}`）；详情页 `WebPage` + `BreadcrumbList`；列表/区块页 `ItemList`（前 20 条）。

**P1-3 OG / Twitter 缺图缺 URL**
- 处理：做 1200×630 默认 OG 图；`layout.tsx` 补 `openGraph.images`、`openGraph.url`、`twitter.card=summary_large_image`。

**P1-4 详情页 title 冗长、desc 过短**
- 现状：`Khroma官网 - Khroma - AI调色盘生成工具 - NavShell`（名称重复两次，40 字）；desc 9 字。
- 处理：title 改 `${name} - ${首标签}｜${brand}` 并截断 30 字；desc 拼 `desc + 标签 + 收录说明`，60–80 字。

**P1-5 首页缺 canonical、h1 不含核心词**
- 处理：首页输出 `alternates.canonical: "/"`；h1 调整为「发现值得收藏的好网站」+ 副标题含「网址导航」，或在 h1 中并入「导航站」；title 可加长尾（如「NavShell · 开箱即用的网址导航站」）。

**P1-6 `/terms` 标题 4 字、无品牌**
- 处理：`用户协议 · NavShell`，独立 desc。

**P1-7 搜索页与私有页未设索引策略**
- 处理：`/search` 加 `noindex, follow`，robots.txt 加 `Disallow: /search`；`/user`、`/bookmark` 加 `noindex`。

**P1-8 sitemap 覆盖不全**
- 处理：补 `/blocks/*`、`/tags/*`、`/articles/*`、`/books/*`、`/pricing`、`/about`、`/terms`；每条补 `lastModified`；条目上千后改 sitemap index 分片。

### P2 体验与抓取预算

**P2-1 首页过重**：953 KB HTML、225 img、24 preload、19 chunk。处理：首屏图标 eager、其余 `loading="lazy"`；preload 收敛到前 12；列表 SSR 只出首屏 N 条；图标统一输出 webp。

**P2-2 `/go` 吃掉链接图**：首页 216 个 `/go` 且被 Disallow。处理：卡片主链接改详情页（P0-3 已覆盖），外链按钮保留 `/go` 并加 `rel="nofollow"`。

**P2-3 404 页未定制**：`/404test` 返回的是通用 404 文案。处理：自定义 `not-found.tsx`，带品牌、搜索框与热门入口，把 404 变成内链入口。

**P2-4 中文渠道**：提交百度站长（含主动推送 API）与必应站长；Google 侧至少配 Search Console 看索引覆盖率。

**P2-5 可见面包屑**：详情页补「首页 › 分类 › 站点」，与 BreadcrumbList 对齐。

## 四、执行顺序

1. 先做端口迁移（P0-1），因为 canonical/sitemap 都在这个域名上，先定 URL 再改代码，避免改两遍。
2. 同一版代码做 P0-2 + P0-3（URL 统一、内链打通），重建镜像后验证：`/sites/x.html` 301 → 200 只有一份；首页 `/sites/` 链接 ≥ 100。
3. 下一版做 P1 全批（metadata、JSON-LD、OG、sitemap 补全），一次发版。
4. 上线后提交站长平台，两周后看索引量与抓取频次。

## 五、验收口径

- `curl -sI https://autonav.de5.net/sites/khroma.html` 应 301，`/sites/khroma` 200。
- 首页 View Source 中 `/sites/` 链接 ≥ 100。
- `/sitemap.xml` 中 URL 全为 `https://autonav.de5.net`（无端口）。
- 各列表页 title 互不相同且与 h1 主题一致。
- Rich Results Test 能识别首页 `WebSite`、详情页 `BreadcrumbList`、列表页 `ItemList`。

## 六、修复记录（本地已验证，待线上部署）

测试期站点继续跑 8443，URL 全部由 `site.url` 驱动，代码里不硬编码端口；备案后把 `site.url` 改成 `https://autonav.de5.net` 一处即可整站切 443，不需要再改代码。

| 项 | 状态 | 本地验证结果 |
|---|---|---|
| P0-2 URL 统一 | 已改 | `/sites/khroma.html` → 301 → `/sites/khroma`；详情页 canonical 无 `.html`；标题 24 字、描述 59 字 |
| P0-3 内链打通 | 已改 | 首页 `/sites/` 链接从 0 变为 216；分类页同样有链接（卡片标题输出真实 `<a>`） |
| P1-1 列表页标题 | 已改 | 排行榜「网址推荐榜｜NavShell」、次级「按场景整理的极简入口｜NavShell」、标签云「快速筛选 · 标签云｜NavShell」、分类页带真实收录数与 canonical |
| P1-2 结构化数据 | 已改 | 首页 `WebSite` + `SearchAction` 1 处；详情页 `BreadcrumbList` 1 处 |
| P1-3 OG / Twitter | 已改 | 根布局输出 `og:image`（`/og.png`，1200×630）、`og:url`、`twitter:summary_large_image` |
| P1-4 详情页文案 | 已改 | `Khroma - AI设计工具｜NavShell`（24 字），描述 59 字 |
| P1-5 首页 canonical、h1 | 已改 | canonical 指向 `/`；h1 改为「发现值得收藏的 AI 工具与网址导航」 |
| P1-6 条款页标题 | 已改 | 「用户协议｜NavShell」 |
| P1-7 索引策略 | 已改 | `/search?s=ai` 输出 `noindex, follow`；robots 增补 `/search`、`/user`、`/bookmark` |
| P1-8 sitemap 覆盖 | 已改 | 1561 条：+17 分类页、+60 标签页、+pricing/about/submit/terms；静态/分类/标签页补 lastmod（覆盖 1461 条） |
| 热门站点分享图 | 已改 | 前 60 个站点各一张 1200×630 专属卡（`public/og/{slug}.jpg`），`og:image` / `twitter:image` 同步，其余回落 `/og.png` |
| 详情页面包屑死链 | 已改 | 原指向不存在的 `/favorites/{分类}`（404），改为 `/blocks/{blockKey}` |
| 分类页结构化数据 | 已改 | `/blocks/*` 输出 `ItemList`（含 position、站点 URL、总数） |
| 图片加载策略 | 已改 | 225 张图标全部 `lazy` + 216 张带 `width/height`；图片 preload 标签 203 → 0 |
| 首页体积 | 已改 | HTML 987 → 496 KB，gzip 92 → 76 KB；/sites 内链保持 216 条，SSR 里的 /go 链接归零 |
| 静态资源缓存 | 已改 | `/icons/*`（内容哈希命名）`immutable` 一年，`/og.png`、`/og/*` 7 天 |

尚未处理：P0-1 端口迁移（等备案）、`/tags/*` 列表页 ItemList、无更新时间字段的 100 条 sitemap lastmod、备案后 8443→443 的 301 过渡。
