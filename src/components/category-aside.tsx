"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Link2, PanelLeftClose } from "lucide-react";
import { NavIcon } from "@/components/nav-icons";
import { useNavData } from "@/lib/nav/context";
import { useNavStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** lg 断点：与 Tailwind `lg` 一致（1024px）。 */
const LG_QUERY = "(min-width: 1024px)";
/** Header 高度：mobile h-16=64px，lg h-20=80px。 */
const HEADER_HEIGHT = { mobile: 64, lg: 80 } as const;

/** 定位联动阈值元素：#hot 的下一个兄弟节点（时区条），找不到回退 #hot。 */
function resolveThresholdElement(): HTMLElement | null {
  const hot = document.querySelector<HTMLElement>("section#hot");
  const sibling = hot?.nextElementSibling;
  return sibling instanceof HTMLElement ? sibling : hot;
}

/**
 * 首页滚动联动 Hook：仅在 `/` 且 lg 宽度下，监听阈值元素（时区条）进入视口，
 * 把结果写入非持久化的 asideAutoVisible；窄屏 / 其他路由不注册监听。
 */
export function useAsideAutoVisibility() {
  const pathname = usePathname();
  const setAsideAutoVisible = useNavStore((state) => state.setAsideAutoVisible);

  useEffect(() => {
    // 非首页先复位，避免从首页带过去的可见态污染其他路由。
    if (pathname !== "/") {
      setAsideAutoVisible(false);
      return;
    }

    const mql = window.matchMedia(LG_QUERY);

    const update = () => {
      if (!mql.matches) {
        setAsideAutoVisible(false);
        return;
      }
      const threshold = resolveThresholdElement();
      if (!threshold) return;
      const tzTop = threshold.getBoundingClientRect().top;
      // 阈值元素顶部进入视口即展开；回到视口上方即折叠（几何判断，不写死滚动像素）。
      const visible = tzTop < window.innerHeight;
      setAsideAutoVisible(visible);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    mql.addEventListener("change", update);
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      mql.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname, setAsideAutoVisible]);
}

export function CategoryAside() {
  const { panels, sidebarItems, total } = useNavData();
  const pathname = usePathname();
  const activeCategory = useNavStore((state) => state.activeCategory);
  const activeSub = useNavStore((state) => state.activeSub);
  const selectCategory = useNavStore((state) => state.selectCategory);
  const toggleAside = useNavStore((state) => state.toggleAside);
  const [openItems, setOpenItems] = useState<string[]>([]);
  /** 滚动高亮：滚到哪个区块，侧栏就点亮哪一条（不依赖用户点击）。 */
  const [spyId, setSpyId] = useState<string | null>(null);
  const isHome = pathname === "/";
  /** 首页联动态下侧栏的 inline 顶边位置；态 B 跟随阈值顶边，态 C 吸附 header 下方。 */
  const [asideTop, setAsideTop] = useState<number | null>(null);

  useEffect(() => {
    if (pathname !== "/") return;
    /** 取"已经滚过标题线"的最后一个区块作为当前分类；比 IntersectionObserver 更稳。 */
    const onScroll = () => {
      const sections = Array.from(document.querySelectorAll<HTMLElement>('[id^="block-"]'));
      if (!sections.length) return;
      let current = sections[0].id;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 96) current = section.id;
      }
      setSpyId(current.replace(/^block-/, ""));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // 首页：随滚动实时计算侧栏顶边；次级导航页保持现有固定顶边，不参与联动。
  useEffect(() => {
    if (!isHome) return;
    const mql = window.matchMedia(LG_QUERY);

    const update = () => {
      const threshold = resolveThresholdElement();
      if (!threshold) return;
      const headerH = mql.matches ? HEADER_HEIGHT.lg : HEADER_HEIGHT.mobile;
      const thresholdTop = threshold.getBoundingClientRect().top;
      // 阈值还在 header 下方 → 顶边对齐阈值；越过 header 下沿 → 吸附在 header 下方固定。
      setAsideTop(Math.max(headerH, thresholdTop));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    mql.addEventListener("change", update);
    return () => {
      window.removeEventListener("scroll", update);
      mql.removeEventListener("change", update);
    };
  }, [isHome]);

  /** 高亮项跟随滚动：面板高度有限，自动把当前分类滚进可视区。 */
  useEffect(() => {
    if (!spyId) return;
    document
      .querySelector(`aside button[data-cat="${spyId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [spyId]);

  const prefix = pathname === "/secondary" ? "panel" : "block";

  const items =
    pathname === "/secondary"
      ? sidebarItems
          .filter((item) => panels.some((panel) => panel.id === item.id))
          .map((item) => ({ ...item, children: undefined }))
      : sidebarItems;

  const go = (id: string, sub?: string) => {
    selectCategory(id, sub ?? null);
    const target = document.getElementById(`${prefix}-${id}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (sub) {
      setOpenItems((items) =>
        items.includes(id) ? items : [...items, id]
      );
    }
  };

  const count = total;

  return (
    <aside
      className={cn(
        "fixed bottom-0 left-0 z-30 hidden w-[238px] p-3 lg:block",
        // 次级导航：沿用现有固定顶边；首页联动态顶边由 inline style 覆盖，类名仅作首帧兜底。
        "top-16 lg:top-20",
        isHome && "animate-fade-up"
      )}
      style={isHome && asideTop !== null ? { top: asideTop } : undefined}
    >
      <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card card-shadow">
        <div className="brand-hairline h-1 w-full shrink-0 opacity-90" />
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Categories
            </p>
            <h2 className="mt-0.5 text-sm font-semibold text-foreground">
              站点分类
            </h2>
          </div>
          <span className="rounded-full gradient-brand px-2 py-0.5 text-[10px] font-medium text-white shadow-[0_6px_14px_-8px_rgba(241,64,75,0.7)]">
            {count}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-2 no-scrollbar">
          {items.map((item) => {
            const active = activeCategory === item.id || spyId === item.id;
            const showChildren = active && item.children?.length;
            const expanded = openItems.includes(item.id) || showChildren;

            return (
              <div key={item.id} className="mb-0.5">
                <button
                  data-cat={item.id}
                  onClick={() => {
                    go(item.id);
                    setOpenItems((items) =>
                      items.includes(item.id)
                        ? items.filter((id) => id !== item.id)
                        : [...items, item.id]
                    );
                  }}
                  className={cn(
                    "group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[13px] transition",
                    active
                      ? "gradient-brand-soft font-semibold text-brand shadow-[inset_3px_0_0_var(--brand)]"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-lg transition",
                      active
                        ? "gradient-brand-violet text-white shadow-[0_8px_16px_-10px_rgba(134,24,219,0.6)]"
                        : "bg-muted text-muted-foreground group-hover:bg-card group-hover:text-foreground"
                    )}
                  >
                    <NavIcon name={item.icon} className="size-3.5" />
                  </span>
                  <span className="flex-1 truncate">{item.name}</span>
                  {item.children?.length ? (
                    <ChevronDown
                      className={cn(
                        "size-3.5 transition-transform",
                        expanded ? "rotate-180" : ""
                      )}
                    />
                  ) : null}
                </button>

                {item.children?.length && expanded ? (
                  <div className="mb-1 ml-9 mr-1 mt-1 flex flex-wrap gap-1">
                    {item.children.map((child) => (
                      <button
                        key={child}
                        onClick={() => go(item.id, child)}
                        className={cn(
                          "rounded-md px-2 py-1 text-[11px] transition",
                          activeSub === child
                            ? "bg-brand-soft text-brand"
                            : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {child}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div className="my-2 h-px bg-border/70" />

          <button
            onClick={() => {
              const footer = document.getElementById("footer");
              footer?.scrollIntoView({ behavior: "smooth" });
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-[13px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Link2 className="size-3.5" />
            </span>
            友情链接
          </button>
        </div>

        <div className="border-t border-border/60 p-2">
          <button
            onClick={toggleAside}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <PanelLeftClose className="size-3.5" />
            收起侧栏
          </button>
        </div>
      </div>
    </aside>
  );
}

