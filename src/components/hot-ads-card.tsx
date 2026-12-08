"use client";

import Link from "next/link";
import { ArrowUpRight, Flame } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import type { NavAd, NavSite } from "@/data/nav";
import { useNavData } from "@/lib/nav/context";
import { sitePath } from "@/lib/site";
import { cn } from "@/lib/utils";

/** 热门卡格位总数：桌面 6×2 共 12 格，移动端只保留 6 格。 */
const HOT_SLOTS = 12;
const MOBILE_SLOTS = 6;
/** 真实站点固定占前几格，其余交给在投广告填充。 */
const HOT_SITE_COUNT = 3;

/** 热门卡格位：前 HOT_SITE_COUNT 格为热门站点，其余是在投广告（无广告就不渲染该格）。 */
type AdSlot =
  | { kind: "site"; key: string; site: NavSite }
  | { kind: "ad"; key: string; ad: NavAd };

function buildSlots(hotSites: NavSite[], ads: NavAd[]): AdSlot[] {
  const slots: AdSlot[] = hotSites
    .slice(0, HOT_SITE_COUNT)
    .map((site) => ({ kind: "site", key: site.id, site }));
  for (const ad of ads) {
    if (slots.length >= HOT_SLOTS) break;
    slots.push({ kind: "ad", key: ad.id, ad });
  }
  return slots;
}

/** 首页 / 详情页共用的「热门」广告卡：站点 + 在投广告混合填格，不再出现占位灰条。 */
export function HotAdsCard({ className }: { className?: string }) {
  const { hotSiteIds, siteById, ads } = useNavData();
  const hotSites = hotSiteIds
    .map((id) => siteById[id])
    .filter((item): item is NavSite => Boolean(item));
  const slots = buildSlots(hotSites, ads);

  return (
    <section
      className={cn(
        "rounded-[10px] bg-card p-4 shadow-[0_1px_3px_rgba(20,20,30,0.05)] sm:px-[18px] sm:py-4",
        className
      )}
    >
      <div className="flex items-center gap-1.5">
        <Flame className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-medium text-foreground">热门</h2>
        <Link
          href="/submit"
          className="ml-auto inline-flex h-7 items-center gap-1 rounded border border-[#f0b072] bg-[#fdf6ec] px-2.5 text-[11px] text-[#d98526] transition hover:bg-[#fbeedc]"
        >
          <ArrowUpRight className="size-3" />
          立即入驻
        </Link>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {slots.map((slot, index) => {
          // 第 7 格起移动端隐藏
          const mobileHidden = index >= MOBILE_SLOTS;
          const cellClass = cn(
            "group min-w-0 items-center gap-2 rounded-md bg-muted/60 px-2 py-1.5 transition hover:bg-muted",
            mobileHidden ? "hidden sm:flex" : "flex"
          );
          if (slot.kind === "site") {
            return (
              <Link key={slot.key} href={sitePath(slot.site.slug)} className={cellClass}>
                <SiteIcon site={slot.site} size={22} className="rounded-full" />
                <span className="min-w-0 flex-1 truncate text-[12px] text-foreground group-hover:text-brand">
                  {slot.site.name}
                </span>
              </Link>
            );
          }
          // 广告格：图片图标兜底为「广告」字样徽标；外链一律 nofollow
          return (
            <a
              key={slot.key}
              href={slot.ad.url}
              target="_blank"
              rel="nofollow sponsored noopener noreferrer"
              className={cellClass}
              title={`${slot.ad.title}（广告）`}
            >
              {slot.ad.image ? (
                // 图标右上角常驻「广告」角标：《互联网广告管理办法》要求广告可识别，
                // 只把"广告"塞进 title 属性不算显著标明
                <span className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 外链广告图走原始 img，避免 next/image 域名白名单 */}
                  <img
                    src={slot.ad.image}
                    alt={slot.ad.title}
                    referrerPolicy="no-referrer"
                    className="size-[22px] rounded-full object-cover"
                  />
                  <span className="absolute -right-1.5 -top-1.5 rounded-[2px] bg-foreground/75 px-1 text-[8px] leading-[11px] text-background">
                    广告
                  </span>
                </span>
              ) : (
                <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-muted text-[9px] text-muted-foreground">
                  广告
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground group-hover:text-foreground">
                {slot.ad.title}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
