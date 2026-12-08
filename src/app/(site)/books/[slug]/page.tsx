import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BookOpen } from "lucide-react";
import { getBookBySlug, getFeaturedContent } from "@/lib/nav/repo";

export const revalidate = 600;
export const dynamicParams = true;

export const metadata = { title: "书籍期刊" };

/** 书籍详情：书封 + 简介 + 出处，替掉原先指向原型站 book/xxx.html 的卡片跳转。 */
export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const book = await getBookBySlug(decodeURIComponent(slug));
  if (!book) notFound();

  const { books } = await getFeaturedContent();
  const related = books.filter((item) => item.slug !== book.slug).slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-[900px] px-3 pb-10 pt-6 sm:px-5 lg:px-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        返回首页
      </Link>

      <section className="rounded-2xl border border-border/70 bg-card p-5 card-shadow sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="relative mx-auto aspect-[2/3] w-[180px] shrink-0 overflow-hidden rounded-lg bg-[#eef1f4] shadow-[0_16px_36px_-20px_rgba(20,20,30,0.6)] sm:mx-0">
            <Image src={book.cover} alt={book.title} fill sizes="180px" className="object-contain" />
          </div>

          <div className="min-w-0 flex-1">
            <span className="rounded-[3px] bg-[#fdf5ec] px-2 py-1 text-[11px] text-[#e8842f]"># {book.sub}</span>
            <h1 className="mt-2 text-[22px] font-semibold leading-snug text-foreground sm:text-[26px]">{book.title}</h1>
            {book.author ? <p className="mt-1 text-[13px] text-muted-foreground">{book.author} 著</p> : null}

            <p className="mt-3 text-[14px] leading-[1.9] text-foreground/85">{book.desc}</p>
            {book.body ? <p className="mt-2 text-[14px] leading-[1.9] text-foreground/85">{book.body}</p> : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {book.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/tags/${encodeURIComponent(tag)}`}
                  className="rounded-full border border-border/70 px-2.5 py-1 text-[11px] text-muted-foreground transition hover:border-brand/40 hover:text-brand"
                >
                  #{tag}
                </Link>
              ))}
            </div>

            {book.sourceUrl ? (
              <p className="mt-5 flex items-center gap-1 text-[11px] text-muted-foreground">
                <BookOpen className="size-3" />
                条目收录自外部书目，
                <a
                  href={book.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-0.5 text-brand hover:underline"
                >
                  查看出处
                  <ArrowUpRight className="size-3" />
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="mt-6">
          <h2 className="mb-2.5 text-sm font-semibold text-foreground">相关书目</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((item) => (
              <Link key={item.slug} href={`/books/${item.slug}`} className="group flex gap-3 rounded-xl border border-border/70 bg-card p-3 transition hover:shadow-[0_10px_24px_-16px_rgba(20,20,30,0.35)]">
                <div className="relative aspect-[2/3] w-[52px] shrink-0 overflow-hidden rounded bg-[#eef1f4]">
                  <Image src={item.cover} alt={item.title} fill sizes="52px" className="object-contain" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-foreground group-hover:text-brand">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{item.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
