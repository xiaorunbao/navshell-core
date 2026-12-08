"use client";

import { useEffect, useState } from "react";

/** flag 为 ISO 国家码，对应 public/flags 下的本地 SVG 国旗。 */
const CITIES = [
  { label: "北京", tz: "Asia/Shanghai", flag: "cn" },
  { label: "马尼拉", tz: "Asia/Manila", flag: "ph" },
  { label: "吉隆坡", tz: "Asia/Kuala_Lumpur", flag: "my" },
  { label: "新加坡", tz: "Asia/Singapore", flag: "sg" },
  { label: "东京", tz: "Asia/Tokyo", flag: "jp" },
  { label: "伦敦", tz: "Europe/London", flag: "gb" },
  { label: "中欧", tz: "Europe/Berlin", flag: "de" },
  { label: "美东", tz: "America/New_York", flag: "us" },
  { label: "美西", tz: "America/Los_Angeles", flag: "us" },
];

function formatTime(tz: string, now: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);
}

/** 多时区实时时钟条：纯前端按浏览器本地时间换算各城市时区。 */
export function TimezoneBar() {
  /**
   * 首帧必须与 SSR 输出一致：服务端渲染时没有“当前时间”，
   * 这里先渲染占位符，挂载后再写入真实时间，避免 hydration 文本不匹配。
   */
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-border/70 bg-card px-4 py-2.5 card-shadow">
      {CITIES.map((city) => (
        <span
          key={city.tz}
          className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
        >
          {/* 本地国旗 SVG：固定小矩形，圆角裁切避免比例失真 */}
          <img
            src={`/flags/${city.flag}.svg`}
            alt={city.label}
            className="h-3 w-4 rounded-[2px] object-cover"
            loading="lazy"
          />
          <span>{city.label}</span>
          <span className="tabular-nums text-foreground/80">
            {now ? formatTime(city.tz, now) : "--:--:--"}
          </span>
        </span>
      ))}
    </div>
  );
}
