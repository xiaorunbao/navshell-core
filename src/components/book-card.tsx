"use client";

import Image from "next/image";
import Link from "next/link";
import type { NavBook } from "@/lib/nav/types";

/** 书籍卡：竖版书封 + 书名 + 简介，点卡片进站内 /books/[slug]。 */
export function BookCard({ book }: { book: NavBook }) {
  return (
    <Link href={`/books/${book.slug}`} className="group block">
      <div className="relative aspect-[2/3] overflow-hidden rounded-[6px] bg-[#eef1f4] shadow-[0_14px_28px_-18px_rgba(20,20,30,0.6)] transition duration-300 group-hover:-translate-y-0.5">
        <Image
          src={book.cover}
          alt={book.title}
          fill
          sizes="(max-width: 640px) 30vw, 12vw"
          className="object-contain"
        />
        <span className="absolute left-2 top-2 rounded-[3px] bg-black/45 px-1.5 py-0.5 text-[10px] text-white/90 backdrop-blur-sm">
          {book.sub}
        </span>
      </div>

      <p className="mt-2 truncate text-[12.5px] text-foreground group-hover:text-brand">
        {book.title}
      </p>
      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{book.desc}</p>
    </Link>
  );
}
