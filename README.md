# NavShell · 开箱即用的导航站

一套可自部署的导航站前端壳：分类导航、站点详情、排行榜、标签、搜索、收藏、投稿与评论审核、后台 CRUD、贴牌配置、SEO 与运维脚本。
**源码免费，数据另购**——数据包不随代码分发，见 [许可与署名](docs/许可与署名.md)。

## 特性

- Next.js 16 + React 19 + TypeScript + Tailwind CSS 4，SSR 与 ISR
- 首页首屏 6 区块 × 8 条，其余走 `/api/nav/blocks` 分页与 `/api/nav/search`
- 后台：站点/分类/区块/标签 CRUD、投稿与评论审核、广告位、站点设置即时生效
- 贴牌：品牌名/字标/主题色/备案号/页脚署名全部走 `nav_setting`，改配置不改代码
- 交付：Docker + `/setup` 初始化向导 + 版本化迁移 + 备份/恢复 + 健康检查 + 告警
- 安全：安全响应头/CSP、`is_admin` 数据库鉴权、初始化口令、公开写接口限流、下载令牌、安全自检脚本
- 质量：冒烟 151 项、单测 70 项、安全自检 30 项、数据体检 11 项

## 快速开始（Docker）

```bash
cp .env.example .env
# 必填：NAV_AUTH_SECRET、NAV_LEAD_SECRET、NAV_DEMO_PASSWORD、NAV_SETUP_TOKEN
# 生成密钥：openssl rand -hex 32
docker compose up -d --build  # db + web + proxy，默认 http://localhost:8080
```

容器启动会先跑迁移，再按 `NAV_DEMO_ACCOUNT` / `NAV_DEMO_PASSWORD` 创建管理员并写 `is_admin='Y'`，最后起服务；密钥缺失或密码弱于 12 位会拒绝启动。

首次访问会 307 到 `/setup`。没有 `NAV_SETUP_TOKEN` 时只允许本机访问；公网初始化请打开 `https://你的域名/setup?token=<NAV_SETUP_TOKEN>`。管理员由数据库 `nav_user.is_admin='Y'` 控制，登录入口 `/login`；不再使用环境变量白名单。

已有库升级：

```bash
node scripts/migrate.mjs status   # 查看待应用版本
node scripts/migrate.mjs up
```

## 本地开发

```bash
pnpm install --frozen-lockfile
pnpm dev --port 3100              # 需要本地 MySQL，连接串见 .env.example
pnpm build && pnpm start --port 3100
```

## 配置项（`nav_setting`）

| 键 | 说明 |
| --- | --- |
| `brand.name` / `brand.upper` / `brand.title` | 品牌名、登录页大写、首页标题 |
| `brand.description` | 首页 description 与关于页正文 |
| `brand.credit` | 页脚许可署名，留空不展示（商业数据包客户可清空） |
| `brand.logo` / `brand.logoDark` | 字标路径；留空使用文字字标 |
| `theme.primary` | 主题主色，注入 `--brand` / `--primary` / `--ring` |
| `site.url` / `site.icp` / `site.icpLink` | 站点根地址、备案号、备案外链 |
| `payment.enabled` / `payment.amount` | 付费收录开关与价格 |
| `pricing.sku.standard` / `subscribe` / `custom` / `deploy` | 数据包 / 订阅 / 定制 / 代部署四档价格（元） |
| `license.domain` | 授权域名；为空表示不启用拦截 |

后台入口 `/admin/settings`，保存后 `revalidateTag` 立即生效。

## 定价与订单

`/pricing` 展示四档 SKU 并接受下单，`/refund` 是退款与交付口径；后台 `/admin/orders` 是订单台账，人工确认收款后发下载链接。
状态：`created → paid → delivered`，`paid/delivered → refunded`，每次流转写 `statusHistory`。
后台 `/admin/funnel` 看「访问 → 留资 → 下载 → 下单」四段漏斗，并按渠道拆分；转化率按去重线索计算。
操作细节见 [定价与订单说明](docs/定价与订单说明.md)。

## 数据包

数据包是独立商品，不随仓库分发（`packages/` 已 gitignore）。当前 `ai-tools-2026Q4`：可售 508 条、样品 100 条、内部全量 874 条（含 public 描述，仅演示）。

```bash
node scripts/export-package.mjs --id ai-tools-2026Q4 --version 2026Q4
node scripts/package-sample.mjs   # 生成 data/samples/ai-tools-2026Q4-sample.zip
node scripts/import-nav-data.mjs --mode package --file packages/ai-tools-2026Q4/meta.json
```

格式、字段、校验和与交付流程见 [数据包交付说明](docs/数据包交付说明.md)。

## 文档

- [落地计划](docs/落地计划-免费壳与数据订阅.md)：商业模式、门禁、验证口径
- [定价与订单说明](docs/定价与订单说明.md)：四档 SKU、订单流转、后台操作
- [许可与署名](docs/许可与署名.md)：软件/数据/第三方三层权利；数据包许可见 [LICENSE-DATA](LICENSE-DATA)
- [数据包交付说明](docs/数据包交付说明.md)：包结构、导出/导入、条数口径、客户交付流程
- [落地页与样品领取](docs/落地页与样品领取.md)：`/start` 转化路径、留资接口与后台线索台账
- [安全审计](docs/安全审计-2026-12-01.md)：安全自检、已修复漏洞、剩余风险
- [部署到公网](docs/部署到公网.md)：`autonav.de5.net`、Caddy 自动 HTTPS、生产 compose
- [迁移授权书模板](docs/迁移授权书模板.md)：客户自有数据迁移签署用
- [部署指南](docs/delivery/部署指南.md)、[备份与恢复](docs/delivery/备份与恢复.md)、[升级指南](docs/delivery/升级指南.md)、[常见故障](docs/delivery/常见故障.md)、[监控与告警](docs/delivery/监控与告警.md)
- [起站演示脚本](docs/起站演示.md)

## 许可

源代码适用 [LICENSE](LICENSE)：允许商用、修改、自部署与再分发，须保留署名；**禁止转售数据包**。
数据包适用 [LICENSE-DATA](LICENSE-DATA)：绑定客户主体与授权域名，禁止转售、再分发与并入数据产品。
站点数据、商标与描述的权利归各自权利人，使用者自行确认合规。

## 安全提示

- 生产没有默认密钥：`NAV_AUTH_SECRET` / `NAV_LEAD_SECRET` 缺失、过短或仍是旧示例值会直接报错；会话与下载令牌不会回退到公开默认值。
- 容器启动会按 `NAV_DEMO_ACCOUNT` / `NAV_DEMO_PASSWORD` 创建 `is_admin='Y'` 的管理员，并吊销种子库默认 demo 凭证；生产禁止 `demo1234`。
- 公网首次初始化必须带 `NAV_SETUP_TOKEN`；不配置时 `/setup` 只允许本机 IP 访问。
- 登录/领取/投稿/下单/评论都有进程内限流，多实例部署需换 Redis 等共享存储。
- 提供 `npm run security:check`（安全头、后台鉴权、敏感文件、开放重定向、SQLi 探针、下载令牌、路径穿越）。
- `/setup` 完成后会锁定；迁移只走版本化脚本，不要手改生产库。
