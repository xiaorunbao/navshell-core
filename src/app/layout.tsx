import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreHydrator } from "@/components/store-hydrator";
import { SettingsProvider } from "@/components/settings-provider";
import { getSettings, siteBaseUrl } from "@/lib/settings";
import { brandColorVars } from "@/lib/settings-shared";

/**
 * 元信息跟着配置表走：换品牌只改 nav_setting，不动代码。
 * 读库失败时 getSettings 已回落默认值，这里不需要再兜一次。
 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const base = siteBaseUrl(settings);
  const ogImage = `${base}/og.png`;
  return {
    metadataBase: new URL(base),
    title: settings.brandTitle,
    description: settings.brandDescription,
    applicationName: settings.brandName,
    openGraph: {
      type: "website",
      siteName: settings.brandName,
      title: settings.brandTitle,
      description: settings.brandDescription,
      url: base,
      images: [{ url: ogImage, width: 1200, height: 630, alt: settings.brandTitle }],
    },
    // 微信/微博/X 分享的卡片图，缺了就只有纯文本
    twitter: {
      card: "summary_large_image",
      title: settings.brandTitle,
      description: settings.brandDescription,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  // 主题色在 body 上注入 CSS 变量：亮/暗两套都从这里派生，改配置即换色
  const themeVars = brandColorVars(settings.themePrimary) as CSSProperties;
  const base = siteBaseUrl(settings);

  // 站点级结构化数据：声明品牌实体 + 站内搜索。
  // Organization 是 AI/搜索理解「这是谁」的锚点，WebSite 说明「这是什么站」，两者用 @graph 关联。
  const siteLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${base}/#organization`,
        name: settings.brandName,
        url: base,
        logo: `${base}/icon.png`,
        description: settings.brandDescription,
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        name: settings.brandName,
        url: base,
        description: settings.brandDescription,
        inLanguage: "zh-CN",
        publisher: { "@id": `${base}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${base}/search?s={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-screen bg-background antialiased" style={themeVars}>
        <script
          type="application/ld+json"
          // 结构化数据由配置拼成，不含用户输入
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteLd) }}
        />
        <SettingsProvider value={settings}>
          <TooltipProvider delayDuration={200}>
            <StoreHydrator />
            {children}
          </TooltipProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
