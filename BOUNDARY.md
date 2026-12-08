# 开源边界

本文件由 `scripts/oss-boundary.mjs` 按 `oss-boundary.config.json` 生成，改边界请改配置。

公开文件数：1908

## 公开仓里用覆盖件替换的模块

- `src/components/start-view.tsx` ← `oss-core-overrides/src/components/start-view.tsx`
- `src/components/pricing-view.tsx` ← `oss-core-overrides/src/components/pricing-view.tsx`
- `src/app/(site)/pricing/page.tsx` ← `oss-core-overrides/src/app/(site)/pricing/page.tsx`
- `package.json` ← `oss-core-overrides/package.json`
- `src/lib/commerce.ts` ← `oss-core-overrides/src/lib/commerce.ts`
- `src/lib/payment.ts` ← `oss-core-overrides/src/lib/payment.ts`
- `src/app/api/funnel/event/route.ts` ← `oss-core-overrides/src/app/api/funnel/event/route.ts`
- `src/app/api/source/route.ts` ← `oss-core-overrides/src/app/api/source/route.ts`
- `src/app/api/sample/[id]/route.ts` ← `oss-core-overrides/src/app/api/sample/[id]/route.ts`

## 不在本仓的内容

- `src/lib/commerce.ts` — 付费开关背后的商品与交付口径
- `src/lib/orders.ts` — 订单与收款
- `src/lib/payment.ts` — 支付渠道
- `src/lib/leads.ts` — 线索库
- `src/lib/leads-shared.ts` — 线索字段与校验
- `src/lib/funnel.ts` — 漏斗聚合
- `src/lib/funnel-shared.ts` — 漏斗事件口径
- `src/app/api/orders/**` — 下单接口
- `src/app/api/leads/**` — 留资接口
- `src/app/api/funnel/event/route.ts` — 埋点写入漏斗表
- `src/app/api/funnel/**` — 漏斗查询接口
- `src/app/api/admin/orders/**` — 订单后台接口
- `src/app/api/admin/leads/**` — 线索后台接口
- `src/app/api/admin/funnel/**` — 漏斗后台接口
- `src/app/(site)/admin/orders/**` — 订单后台页
- `src/app/(site)/admin/leads/**` — 线索后台页
- `src/app/(site)/admin/funnel/**` — 漏斗后台页
- `src/components/admin-orders-view.tsx` — 订单后台视图
- `src/components/admin-leads-view.tsx` — 线索后台视图
- `src/components/admin-funnel-view.tsx` — 漏斗后台视图
- `tests/funnel.test.mjs` — 私有模块的单测
- `tests/leads.test.mjs` — 私有模块的单测
- `tests/license.test.mjs` — 私有模块的单测
- `scripts/import-nav-data.mjs` — 数据包导入管线
- `scripts/export-package.mjs` — 数据包导出管线
- `scripts/package-sample.mjs` — 样品包切片
- `scripts/verify-nav-data.mjs` — 数据体检口径
- `scripts/fetch-icons.mjs` — 图标抓取与清洗
- `scripts/export-nav-seed.mjs` — 种子数据导出
- `scripts/repair-nav-links.mjs` — 链接修复策略
- `scripts/license-domain.mjs` — 授权签发
- `scripts/migrate-crawler-tables.mjs` — 采集库结构
- `scripts/cutover-b4.mjs` — 投放切流脚本
- `scripts/gen-og.mjs` — 硬编码本机 Chrome/ffmpeg 路径，作者机器专用
- `docs/落地计划-免费壳与数据订阅.md` — 战略事实源
- `docs/定价与订单说明.md` — 定价成本与毛利
- `docs/数据包交付说明.md` — 交付口径
- `docs/迁移授权书模板.md` — 客户授权书
- `docs/p9-ai-bot-数据库设计评审.md` — 内部评审
- `docs/delivery/**` — 交付物
- `packages/**` — 数据包本体
- `data/downloads/**` — 交付下载物
- `backups/**` — 备份
