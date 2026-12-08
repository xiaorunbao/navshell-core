import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * 全局安全响应头：即使部署时忘了在 nginx/Caddy 配，也不至于裸奔。
 * - CSP 只允许同源脚本/样式与 https 图片；Next 的内联启动脚本需要 unsafe-inline，
 *   开发环境另加 unsafe-eval（HMR 需要），生产环境不加。
 * - frame-ancestors 'none' + X-Frame-Options 双保险，防后台被点击劫持。
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${isProduction ? "" : " ws: wss:"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(isProduction
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  devIndicators: false,
  // 不暴露 Next.js 版本指纹，减少自动化扫描的顺手信息
  poweredByHeader: false,
  // 显式开启响应压缩（gzip/br）：首页此前 1MB 明文传输，移动端首屏直接超时。
  compress: true,
  // cacheComponents / partialPrefetching 为 Next 实验特性，与 `instant` 段配置绑定；
  // 当前原型站点采用标准 RSC 静态导出，关闭以避免详情页等 client 页面在静态预渲染时
  // 触发 "Render in Browser" bailout。后续接入服务端数据后可再评估开启。
  cacheComponents: false,
  partialPrefetching: false,
  // 后台页面用 forbidden() 返回真实 403（而不是 200 + 无权限卡片）
  experimental: {
    authInterrupts: true,
  },
  // 容器交付：产出 .next/standalone，镜像里不用带整个 node_modules
  output: "standalone",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // 站点图标是「内容哈希命名」的静态文件，可以放心长缓存：
        // 默认 max-age=0 会让首页 200+ 个图标每次都回源验证，一次访问就多几百个 RTT
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // 分享图与品牌图按周更新，够用且重生成后最多一周生效
        source: "/og.png",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
      {
        source: "/og/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
      {
        // 管理后台、登录页、初始化向导不进缓存、不被搜索引擎索引
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/login",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/setup",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
