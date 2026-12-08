"use client";

import { useSettings } from "@/components/settings-provider";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  alt?: string;
  /**
   * auto：跟随主题自动切换（浅色用深字标、深色用反白字标）
   * light：强制用浅色字标——用于「永远是白底」的容器（如登录页白色胶囊）
   */
  variant?: "auto" | "light";
};

/**
 * 品牌字标：两版透明 PNG 都来自 scripts/build-brand-logo.mjs，
 * 边缘是真实 alpha，不含白底，所以叠在浅色/深色页面上都不会有色差方块。
 */
export function BrandLogo({ className, alt, variant = "auto" }: BrandLogoProps) {
  const settings = useSettings();
  const label = alt ?? settings.brandName;
  const logo = (settings.logo ?? "").trim();
  // 未配置字标时回落到文字字标：中性壳开箱即用，不出现破图
  if (!logo) {
    return (
      <span
        className={cn(
          "inline-flex items-center text-lg font-semibold tracking-tight text-foreground",
          className,
        )}
      >
        {label}
      </span>
    );
  }
  // 深色态未单独配置时，复用浅色字标，避免 img src 为空
  const darkLogo = (settings.logoDark ?? "").trim() || logo;
  if (variant === "light") {
    return <img src={logo} alt={label} className={className} />;
  }
  return (
    <>
      <img src={logo} alt={label} className={cn(className, "dark:hidden")} />
      {/* 深色态：反白字标，装饰性重复图，alt 置空避免重复播报 */}
      <img
        src={darkLogo}
        alt=""
        aria-hidden
        className={cn(className, "hidden dark:block")}
      />
    </>
  );
}
