"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Monitor, Search, Server, Settings, X } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import type { NavSite } from "@/data/nav";
import { useNavData } from "@/lib/nav/context";
import { sitePath } from "@/lib/site";
import { useNavStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 壁纸方案：原型用图片壁纸，本地用同色系渐变代替，保存在本地。 */
const WALLPAPERS = [
  {
    id: "dusk",
    label: "暮色",
    css: "linear-gradient(160deg,#2b3038 0%,#5a4a52 30%,#c9755f 55%,#7d8b86 78%,#33424a 100%)",
  },
  {
    id: "ocean",
    label: "深海",
    css: "linear-gradient(155deg,#0f2027 0%,#203a43 42%,#2c5364 100%)",
  },
  {
    id: "aurora",
    label: "极光",
    css: "linear-gradient(150deg,#1a1b3a 0%,#3d2a66 40%,#7a3f8f 70%,#2b4c7e 100%)",
  },
  {
    id: "sand",
    label: "沙丘",
    css: "linear-gradient(155deg,#3f3428 0%,#7d6046 45%,#c19469 75%,#4d4237 100%)",
  },
] as const;

const WALLPAPER_KEY = "nav-bookmark-wallpaper";

/** 每页图标数，多余部分翻页查看（对应原型底部分页圆点）。 */
const PAGE_SIZE = 16;

type BuiltinTile = {
  id: string;
  name: string;
  kind: "external" | "settings";
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  tint: string;
};

const BUILTIN_TILES: BuiltinTile[] = [
  { id: "server", name: "服务器", kind: "external", href: "https://www.aliyun.com/product/ecs", icon: Server, tint: "from-[#4b6cb7] to-[#182848]" },
  { id: "aliyun", name: "阿里云", kind: "external", href: "https://www.aliyun.com", icon: Monitor, tint: "from-[#ff8a3d] to-[#f04e23]" },
  { id: "settings", name: "设置", kind: "settings", icon: Settings, tint: "from-[#6b7a8f] to-[#333c4d]" },
];

function formatClock(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDate(date: Date) {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${WEEKDAYS[date.getDay()]}`;
}

export function BookmarkView() {
  const { blocks, hotSiteIds } = useNavData();
  const favorites = useNavStore((state) => state.favorites);
  const setQuery = useNavStore((state) => state.setQuery);
  const addRecent = useNavStore((state) => state.addRecent);
  /** 首帧与 SSR 保持一致（占位），挂载后再写入真实时间，避免 hydration 不匹配。 */
  const [now, setNow] = useState<Date | null>(null);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wallpaper, setWallpaper] = useState<string>(WALLPAPERS[0].id);
  const [siteMap, setSiteMap] = useState<Record<string, NavSite>>({});
  const router = useRouter();

  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(WALLPAPER_KEY);
    if (!saved || !WALLPAPERS.some((item) => item.id === saved)) return;
    const timer = window.setTimeout(() => setWallpaper(saved), 0);
    return () => window.clearTimeout(timer);
  }, []);

  /** 收藏与推荐位都只按 id 批量取站点，书签页不再依赖全站快照。 */
  const fallbackIds = useMemo(() => {
    const recommend = blocks.find((block) => block.id === "recommend");
    return (recommend?.siteIds ?? hotSiteIds).slice(0, 16);
  }, [blocks, hotSiteIds]);

  useEffect(() => {
    const ids = (favorites.length ? favorites : fallbackIds).slice(0, 48);
    if (!ids.length) return;
    let active = true;
    fetch(`/api/nav/sites?ids=${ids.join(",")}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items?: NavSite[] }) => {
        if (!active) return;
        const map: Record<string, NavSite> = {};
        for (const site of data.items ?? []) map[site.id] = site;
        setSiteMap(map);
      })
      .catch(() => {
        if (active) setSiteMap({});
      });
    return () => {
      active = false;
    };
  }, [favorites, fallbackIds]);

  const favoriteSites = useMemo(
    () => favorites.map((id) => siteMap[id]).filter(Boolean) as NavSite[],
    [favorites, siteMap]
  );

  const fallbackSites = useMemo(
    () => fallbackIds.map((id) => siteMap[id]).filter(Boolean).slice(0, 16) as NavSite[],
    [fallbackIds, siteMap]
  );

  const apps = favoriteSites.length > 0 ? favoriteSites : fallbackSites;
  /** 内置磁贴 + 站点图标，一起翻页。 */
  const tiles = useMemo(
    () => [
      ...BUILTIN_TILES.map((tile) => ({ type: "builtin" as const, tile })),
      ...apps.map((site) => ({ type: "site" as const, site })),
    ],
    [apps]
  );

  const pageCount = Math.max(1, Math.ceil(tiles.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const visible = tiles.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const wallpaperCss =
    WALLPAPERS.find((item) => item.id === wallpaper)?.css ?? WALLPAPERS[0].css;

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setQuery(keyword);
    router.push("/");
  };

  const pickWallpaper = (id: string) => {
    setWallpaper(id);
    window.localStorage.setItem(WALLPAPER_KEY, id);
  };

  return (
    <div
      className="relative -mt-16 min-h-screen overflow-hidden text-white transition-[background-image] duration-500 lg:-mt-20"
      style={{ backgroundImage: wallpaperCss }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/30" />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center px-4 pt-24 pb-10 sm:pt-28">
        {/* 时钟 */}
        <div className="text-center">
          <h1 className="text-5xl font-light tracking-widest tabular-nums sm:text-6xl">
            {now ? formatClock(now) : "--:--:--"}
          </h1>
          <p className="mt-3 text-sm text-white/70">
            {now ? formatDate(now) : "正在同步本地时间…"}
          </p>
        </div>

        {/* 磨砂搜索框 */}
        <form
          onSubmit={submitSearch}
          className="mt-8 flex h-12 w-full items-center gap-2.5 rounded-2xl border border-white/15 bg-white/20 px-4 backdrop-blur-md transition focus-within:bg-white/25"
        >
          <Search className="size-4 shrink-0 text-white/70" />
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="搜索"
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/60"
          />
        </form>

        {/* 应用图标网格 */}
        <div className="mt-10 grid w-full grid-cols-4 gap-x-4 gap-y-7">
          {visible.map((item) =>
            item.type === "builtin" ? (
              <BuiltinTileView
                key={item.tile.id}
                tile={item.tile}
                onSettings={() => setSettingsOpen(true)}
              />
            ) : (
              <button
                key={item.site.id}
                onClick={() => {
                  addRecent(item.site.id);
                  router.push(sitePath(item.site.slug));
                }}
                className="group flex flex-col items-center gap-2"
              >
                <SiteIcon
                  site={item.site}
                  size={60}
                  className="rounded-2xl ring-1 ring-white/20 transition group-hover:scale-105"
                />
                <span className="max-w-full truncate text-xs text-white/90">
                  {item.site.name}
                </span>
              </button>
            )
          )}
        </div>

        {/* 分页圆点：图标超过一页时按页切换 */}
        <div className="mt-auto flex items-center gap-2 pt-10">
          {Array.from({ length: pageCount }).map((_, index) => (
            <button
              key={index}
              onClick={() => setPage(index)}
              aria-label={`第 ${index + 1} 页`}
              className={cn(
                "size-2 rounded-full transition",
                index === current ? "bg-white" : "bg-white/40 hover:bg-white/70"
              )}
            />
          ))}
        </div>
      </div>

      {settingsOpen && (
        <SettingsPanel
          wallpaper={wallpaper}
          onPick={pickWallpaper}
          onClose={() => setSettingsOpen(false)}
          favoriteCount={favoriteSites.length}
        />
      )}
    </div>
  );
}

function BuiltinTileView({
  tile,
  onSettings,
}: {
  tile: BuiltinTile;
  onSettings: () => void;
}) {
  const Icon = tile.icon;
  const inner = (
    <>
      <span
        className={cn(
          "grid size-[60px] place-items-center rounded-2xl bg-gradient-to-br ring-1 ring-white/20 transition group-hover:scale-105",
          tile.tint
        )}
      >
        <Icon className="size-7 text-white/90" />
      </span>
      <span className="max-w-full truncate text-xs text-white/90">{tile.name}</span>
    </>
  );

  if (tile.kind === "settings") {
    return (
      <button onClick={onSettings} className="group flex flex-col items-center gap-2">
        {inner}
      </button>
    );
  }

  return (
    <a
      href={tile.href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col items-center gap-2"
    >
      {inner}
    </a>
  );
}

/** 设置面板：切换壁纸方案 / 查看本地收藏数量 / 回到首页。 */
function SettingsPanel({
  wallpaper,
  onPick,
  onClose,
  favoriteCount,
}: {
  wallpaper: string;
  onPick: (id: string) => void;
  onClose: () => void;
  favoriteCount: number;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#2a2f38]/90 p-5 text-white shadow-2xl">
        <div className="flex items-center gap-2">
          <Settings className="size-4 text-white/70" />
          <h2 className="flex-1 text-[15px] font-medium">书签页设置</h2>
          <button onClick={onClose} aria-label="关闭设置" className="text-white/60 hover:text-white">
            <X className="size-4" />
          </button>
        </div>

        <p className="mt-4 text-[12px] text-white/60">壁纸</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {WALLPAPERS.map((item) => (
            <button
              key={item.id}
              onClick={() => onPick(item.id)}
              className={cn(
                "relative h-16 overflow-hidden rounded-lg ring-1 transition",
                wallpaper === item.id ? "ring-2 ring-white" : "ring-white/20 hover:ring-white/50"
              )}
              style={{ backgroundImage: item.css }}
            >
              <span className="absolute inset-x-0 bottom-0 bg-black/35 py-0.5 text-[10px] text-white/85">
                {item.label}
              </span>
              {wallpaper === item.id && (
                <Check className="absolute right-1 top-1 size-3.5 text-white" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-[12px]">
          <span className="text-white/70">本地收藏</span>
          <span className="tabular-nums">{favoriteCount} 个站点</span>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => onPick(WALLPAPERS[0].id)}
            className="h-9 rounded-lg border border-white/20 px-3 text-[12px] text-white/80 transition hover:bg-white/10"
          >
            恢复默认
          </button>
          <button
            onClick={onClose}
            className="h-9 rounded-lg bg-[#e8453c] px-4 text-[12px] font-medium text-white transition hover:bg-[#d93b33]"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
