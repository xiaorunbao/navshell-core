# syntax=docker/dockerfile:1
# 多阶段构建：deps（装依赖）→ builder（构建）→ tools（运维脚本依赖）→ runner（精简运行时）

FROM node:22-alpine AS base
# pnpm 用 lockfileVersion 9，锁 9.x 保证与 pnpm-lock.yaml 兼容（package.json 里的 12.x 是虚构版本，corepack 会拒）
RUN npm i -g pnpm@9.15.9
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# 构建期要预渲染首页/关于页，必须有可连的库；默认指向宿主机的本地 MySQL（Docker Desktop 的 host.docker.internal）
ARG DATABASE_URL=mysql://nav_app:nav_app_pwd@host.docker.internal:3307/nav
ENV DATABASE_URL=$DATABASE_URL
ARG APP_URL=http://localhost:8080
ENV APP_URL=$APP_URL
# 直接用 next 可执行文件：仓库里的 pnpm-workspace.yaml 是 pnpm 10 的配置写法，pnpm 9 会当成空 workspace 报错
RUN node node_modules/next/dist/bin/next build

# 独立小工程装 mysql2：standalone 只把依赖打进 server 包，迁移脚本目录拿不到
FROM node:22-alpine AS tools
WORKDIR /tools
RUN npm init -y >/dev/null && npm i --no-save mysql2@3.24.6

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# standalone 自带 server.js 与所需 node_modules；public、static 需要单独拷
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
# 迁移脚本随镜像带上，容器启动前/后都能跑（T3-5 向导复用）
COPY --from=builder /app/sql ./sql
COPY --from=builder /app/data ./data
COPY --from=builder /app/scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=builder /app/scripts/set-admin-password.mjs ./scripts/set-admin-password.mjs
# 合并运维脚本依赖（只有 mysql2 及其传递依赖），standalone 原有目录保留
COPY --from=tools /tools/node_modules ./node_modules
# standalone 以 root 拷贝进来，运行用户是 node：缓存目录必须先建好并授权，
# 否则 ISR / fetch 缓存会报 EACCES（/app/.next/cache 创建失败）
RUN mkdir -p /app/.next/cache && chown -R node:node /app/.next
USER node
EXPOSE 3000
# 启动前自举：迁移 → 按环境变量创建/重置管理员（杜绝种子库 demo1234）→ 起服务
CMD ["sh", "-c", "node scripts/migrate.mjs auto && node scripts/set-admin-password.mjs && exec node server.js"]
