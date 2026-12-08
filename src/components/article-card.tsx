"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarClock, Eye, ThumbsUp } from "lucide-react";
import { RelativeTime } from "@/components/relative-time";
import type { NavArticle } from "@/lib/nav/types";
import { cn } from "@/lib/utils";

const TAG_TONES = [
  "bg-[#fdf0ec] text-[#e07a4f]",
  "bg-[#fdeeee] text-[#e8555f]",
  "bg-[#eef3fd] text-[#4a7fe0]",
  "bg-[#f1ecfe] text-[#8b5cf6]",
] as const;

/** 资讯文章卡：点卡片进站内 /articles/[slug]，不再 window.open 跳原型站。 */
export function ArticleCard({ article }: { article: NavArticle }) {
  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex items-stretch gap-3 rounded-lg border border-border/60 bg-card p-3 transition hover:shadow-[0_10px_24px_-16px_rgba(20,20,30,0.35)]"
    >
      <div className="relative w-[132px] shrink-0 overflow-hidden rounded-md bg-muted sm:w-[150px]">
        <Image
          src={article.thumb}
          alt={article.title}
          fill
          sizes="150px"
          className="object-cover transition duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="line-clamp-2 text-[14px] font-medium leading-[1.5] text-foreground group-hover:text-brand">
          {article.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-[12px] leading-[1.7] text-muted-foreground">
          {article.desc}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {[article.sub, ...article.tags].slice(0, 3).map((tag, index) => (
            <span
              key={`${article.id}-${tag}`}
              className={cn(
                "inline-flex h-5 items-center rounded-[3px] px-1.5 text-[10px]",
                TAG_TONES[index % TAG_TONES.length]
              )}
            >
              # {tag}
            </span>
          ))}
        </div>

        <div className="mt-auto flex items-center gap-3 pt-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <CalendarClock className="size-3" />
            <RelativeTime date={article.date} plain />
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            <Eye className="size-3" />
            {article.views}
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            <ThumbsUp className="size-3" />
            {article.likes}
          </span>
        </div>
      </div>
    </Link>
  );
}
