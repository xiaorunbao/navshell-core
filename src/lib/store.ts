"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "light" | "dark";

type NavUIState = {
  theme: Theme;
  query: string;
  engine: string;
  activeCategory: string | null;
  activeSub: string | null;
  expanded: Record<string, boolean>;
  favorites: string[];
  recent: string[];
  asideCollapsed: boolean;
  /** 滚动驱动的侧栏可见态（仅首页 lg 宽度联动用）；不写入 persist。 */
  asideAutoVisible: boolean;
  compact: boolean;
  selectedSiteId: string | null;

  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setQuery: (query: string) => void;
  setEngine: (engine: string) => void;
  selectCategory: (categoryId: string | null, sub?: string | null) => void;
  toggleExpanded: (id: string) => void;
  toggleFavorite: (siteId: string) => void;
  /** 用服务端收藏列表覆盖本地收藏（登录后同步）。 */
  syncFavorites: (siteIds: string[]) => void;
  addRecent: (siteId: string) => void;
  toggleAside: () => void;
  /** 更新滚动驱动的自动可见态；手动收起 asideCollapsed 优先级高于本字段。 */
  setAsideAutoVisible: (visible: boolean) => void;
  setCompact: (compact: boolean) => void;
  setSelectedSite: (siteId: string | null) => void;
  clearFilters: () => void;
};

export const useNavStore = create<NavUIState>()(
  persist(
    (set, get) => ({
      theme: "light",
      query: "",
      engine: "站内",
      activeCategory: null,
      activeSub: null,
      expanded: {},
      favorites: [],
      recent: [],
      asideCollapsed: false,
      asideAutoVisible: false,
      compact: false,
      selectedSiteId: null,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: get().theme === "dark" ? "light" : "dark" }),
      setQuery: (query) => set({ query }),
      setEngine: (engine) => set({ engine }),
      selectCategory: (categoryId, sub = null) =>
        set({ activeCategory: categoryId, activeSub: sub }),
      toggleExpanded: (id) =>
        set((state) => ({
          expanded: { ...state.expanded, [id]: !state.expanded[id] },
        })),
      toggleFavorite: (siteId) => {
        const on = !get().favorites.includes(siteId);
        set((state) => ({
          favorites: on
            ? [siteId, ...state.favorites]
            : state.favorites.filter((id) => id !== siteId),
        }));
        // 登录用户会同步落库；未登录时服务端返回 401，本地收藏仍然可用。
        if (typeof window !== "undefined") {
          fetch("/api/favorites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ siteId, on }),
          }).catch(() => {});
        }
      },
      syncFavorites: (siteIds) =>
        set({ favorites: [...new Set(siteIds)] }),
      addRecent: (siteId) =>
        set((state) => ({
          recent: [siteId, ...state.recent.filter((id) => id !== siteId)].slice(0, 12),
        })),
      toggleAside: () => set({ asideCollapsed: !get().asideCollapsed }),
      setAsideAutoVisible: (visible) => set({ asideAutoVisible: visible }),
      setCompact: (compact) => set({ compact }),
      setSelectedSite: (siteId) => set({ selectedSiteId: siteId }),
      clearFilters: () => set({ query: "", activeCategory: null, activeSub: null }),
    }),
    {
      name: "nav-ui",
      skipHydration: true,
      partialize: (state) => ({
        theme: state.theme,
        favorites: state.favorites,
        recent: state.recent,
        asideCollapsed: state.asideCollapsed,
        compact: state.compact,
      }),
    }
  )
);
