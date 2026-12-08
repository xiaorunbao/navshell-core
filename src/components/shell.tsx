"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CategoryAside, useAsideAutoVisibility } from "@/components/category-aside";
import { AsideReopen } from "@/components/aside-reopen";
import { FloatingTools } from "@/components/floating-tools";
import { HomeAurora } from "@/components/home-aurora";
import { SiteDetailSheet } from "@/components/site-detail-sheet";
import { useNavStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: React.ReactNode }) {
  const collapsed = useNavStore((state) => state.asideCollapsed);
  const asideAutoVisible = useNavStore((state) => state.asideAutoVisible);
  const pathname = usePathname();
  const isDetail = pathname.startsWith("/sites/");
  const isBookmark = pathname === "/bookmark";
  const isHome = pathname === "/";
  const hasAside = !isDetail && (pathname === "/" || pathname === "/secondary");

  // 注册首页滚动联动（仅首页 lg 宽度生效，Hook 内部做了路由/断点守卫）。
  useAsideAutoVisibility();

  // 手动收起优先级最高；次级导航常驻，首页需滚动联动后才展开。
  const asideShown =
    hasAside && !collapsed && (pathname === "/secondary" || asideAutoVisible);

  return (
    <>
      {isHome && <HomeAurora />}
      <SiteHeader />
      {/* 收起 / 未联动展开时必须真的不渲染：旧实现只改 main 的 padding，内容左移后被面板盖住 */}
      {asideShown && <CategoryAside />}
      <AsideReopen />
      <main
        className={cn(
          "pt-16 transition-[padding] duration-300 lg:pt-20",
          asideShown && "lg:pl-[238px]"
        )}
      >
        <div
          className={cn(
            "w-full",
            !isBookmark &&
              "mx-auto max-w-[1480px] px-3 pb-4 sm:px-5 lg:pl-6 lg:pr-14",
            isDetail && "mx-auto max-w-[1312px]"
          )}
        >
          {children}
        </div>
      </main>
      <SiteDetailSheet />
      <SiteFooter />
      <FloatingTools />
    </>
  );
}