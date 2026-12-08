"use client";

import { usePathname } from "next/navigation";
import { PanelLeftOpen } from "lucide-react";
import { useNavStore } from "@/lib/store";

/**
 * 侧栏展开把手：原型分类栏收起后仍留「展开」入口，本地只做了「收起侧栏」却没有恢复入口，
 * 收起一次就再也点不回来。这里在左边缘贴一枚竖排小标签，点了即展开。
 */
export function AsideReopen() {
  const pathname = usePathname();
  const collapsed = useNavStore((state) => state.asideCollapsed);
  const toggleAside = useNavStore((state) => state.toggleAside);

  // 侧栏只在首页与次级导航页存在；窄屏本来就不渲染侧栏，故整块 lg 以上才显示
  const hasAside = pathname === "/" || pathname === "/secondary";
  if (!hasAside || !collapsed) return null;

  return (
    <button
      onClick={toggleAside}
      aria-label="展开站点分类侧栏"
      title="展开站点分类侧栏"
      className="fixed left-0 top-1/2 z-40 hidden -translate-y-1/2 items-center gap-1 rounded-r-lg border border-l-0 border-border/70 bg-card px-1 py-3 text-[11px] text-muted-foreground shadow-[2px_0_10px_-4px_rgba(20,20,30,0.2)] transition hover:text-brand lg:flex"
    >
      <PanelLeftOpen className="size-3.5" />
      <span className="[writing-mode:vertical-rl] tracking-[2px]">展开分类</span>
    </button>
  );
}
