"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, FileText, LogIn, Shield, User as UserIcon } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import type { NavSite } from "@/data/nav";
import { sitePath } from "@/lib/site";
import { useNavStore } from "@/lib/store";
import type { SessionUser } from "@/lib/auth-shared";
import { cn } from "@/lib/utils";

type MineSubmission = {
  id: string;
  name: string;
  url: string;
  category: string | null;
  status: "pending_payment" | "pending_review" | "live" | "expired" | "rejected";
  paymentStatus: "not_required" | "unpaid" | "paid" | "refunded";
  createTime: string | null;
};

const STATUS_LABEL: Record<MineSubmission["status"], { text: string; tone: string }> = {
  pending_payment: { text: "待支付", tone: "bg-[#fdf5ec] text-[#e8842f]" },
  pending_review: { text: "待审核", tone: "bg-[#fdf5ec] text-[#e8842f]" },
  live: { text: "已收录", tone: "bg-[#f0fbf5] text-[#2aa97b]" },
  expired: { text: "已到期", tone: "bg-[#fdf3f3] text-[#e8453c]" },
  rejected: { text: "未通过", tone: "bg-[#fdf3f3] text-[#e8453c]" },
};

const PAY_LABEL: Record<MineSubmission["paymentStatus"], string> = {
  not_required: "",
  unpaid: "待支付",
  paid: "已支付",
  refunded: "已退款",
};

export default function UserPage() {
  const favorites = useNavStore((state) => state.favorites);
  const [favoriteMap, setFavoriteMap] = useState<Record<string, NavSite>>({});
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [submissions, setSubmissions] = useState<MineSubmission[]>([]);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user: SessionUser | null; isAdmin?: boolean } | null) => {
        setUser(data?.user ?? null);
        setIsAdmin(Boolean(data?.isAdmin && data.user));
      })
      .catch(() => {
        setUser(null);
        setIsAdmin(false);
      })
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch("/api/submissions?mine=1", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { submissions?: MineSubmission[] } | null) => {
        setSubmissions(data?.submissions ?? []);
      })
      .catch(() => setSubmissions([]));
  }, [user]);

  // 收藏站点按 id 批量拉取：个人中心不再依赖全站快照
  useEffect(() => {
    const ids = favorites.slice(0, 48);
    if (!ids.length) {
      setFavoriteMap({});
      return;
    }
    let active = true;
    fetch(`/api/nav/sites?ids=${ids.join(",")}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items?: NavSite[] }) => {
        if (!active) return;
        const map: Record<string, NavSite> = {};
        for (const site of data.items ?? []) map[site.id] = site;
        setFavoriteMap(map);
      })
      .catch(() => {
        if (active) setFavoriteMap({});
      });
    return () => {
      active = false;
    };
  }, [favorites]);

  const favoriteSites = useMemo(
    () => favorites.map((id) => favoriteMap[id]).filter(Boolean) as NavSite[],
    [favorites, favoriteMap]
  );

  if (!checked) {
    return (
      <div className="mx-auto max-w-[1080px] py-16 text-center text-[13px] text-muted-foreground">
        正在读取账号信息…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto flex max-w-[520px] flex-col items-center gap-3 py-24 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
          <UserIcon className="size-6" />
        </span>
        <h1 className="text-[18px] font-medium text-foreground">登录后查看个人主页</h1>
        <p className="text-[12.5px] text-muted-foreground">
          登录后可同步收藏夹、查看投稿进度，收藏与评论都会记在这个账号下。
        </p>
        <Link
          href="/login?redirect=%2Fuser"
          className="mt-1 inline-flex h-10 items-center gap-1.5 rounded-[4px] bg-[#e8453c] px-5 text-[13px] text-white transition hover:bg-[#d93b33]"
        >
          <LogIn className="size-4" />
          去登录
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1080px] py-6">
      {/* 账号卡 */}
      <section className="rounded-[10px] bg-card p-6 shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#fdeaea] text-[20px] font-medium text-[#e8453c]">
            {user.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="size-16 object-cover"
              />
            ) : (
              user.name.slice(0, 1).toUpperCase()
            )}
          </span>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[20px] font-medium text-foreground">{user.name}</h1>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {user.provider === "password" ? "账号登录" : "社交账号登录"} · {user.account}
            </p>
            {isAdmin ? (
              <Link
                href="/admin"
                className="mt-2 inline-flex items-center gap-1 rounded-full border border-brand/30 px-2.5 py-1 text-[11px] text-brand transition hover:bg-brand-soft"
              >
                <Shield className="size-3" />
                进入管理后台
              </Link>
            ) : null}
          </div>

          <div className="flex gap-3">
            <div className="rounded-[8px] border border-[#f6c9c9] bg-[#fdf3f3] px-4 py-2 text-center">
              <p className="text-[18px] font-semibold leading-none tabular-nums text-[#e8453c]">
                {favoriteSites.length}
              </p>
              <p className="mt-1 text-[10px] text-[#e8453c]/80">收藏站点</p>
            </div>
            <div className="rounded-[8px] border border-[#cfe0f7] bg-[#f2f7fe] px-4 py-2 text-center">
              <p className="text-[18px] font-semibold leading-none tabular-nums text-[#3d7ee0]">
                {submissions.length}
              </p>
              <p className="mt-1 text-[10px] text-[#3d7ee0]/80">投稿记录</p>
            </div>
          </div>
        </div>
      </section>

      {/* 我的收藏 */}
      <section className="mt-4 rounded-[10px] bg-card p-5 shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
        <div className="flex items-center gap-1.5">
          <Bookmark className="size-4 text-[#e8555f]" />
          <h2 className="text-[14px] font-medium text-foreground">我的收藏</h2>
          <span className="text-[11px] text-muted-foreground">{favoriteSites.length} 个</span>
          <Link href="/bookmark" className="ml-auto text-[11px] text-muted-foreground hover:text-brand">
            书签视图 →
          </Link>
        </div>

        {favoriteSites.length === 0 ? (
          <p className="mt-4 rounded-[8px] border border-dashed border-border bg-muted/30 py-8 text-center text-[12px] text-muted-foreground">
            还没有收藏，去首页挑几个常用站点试试。
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {favoriteSites.map((site) => (
              <Link
                key={site.id}
                href={sitePath(site.slug)}
                className="group flex min-w-0 items-center gap-2.5 rounded-[8px] bg-muted/40 px-3 py-2.5 transition hover:bg-muted/70"
              >
                <SiteIcon site={site} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] text-foreground group-hover:text-brand">
                    {site.name}
                  </span>
                  <span className="block truncate text-[10.5px] text-muted-foreground">
                    {site.desc}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 我的投稿 */}
      <section className="mt-4 rounded-[10px] bg-card p-5 shadow-[0_1px_3px_rgba(20,20,30,0.05)]">
        <div className="flex items-center gap-1.5">
          <FileText className="size-4 text-[#3d7ee0]" />
          <h2 className="text-[14px] font-medium text-foreground">投稿记录</h2>
          <span className="text-[11px] text-muted-foreground">{submissions.length} 条</span>
          <Link href="/submit" className="ml-auto text-[11px] text-muted-foreground hover:text-brand">
            再投一个 →
          </Link>
        </div>

        {submissions.length === 0 ? (
          <p className="mt-4 rounded-[8px] border border-dashed border-border bg-muted/30 py-8 text-center text-[12px] text-muted-foreground">
            还没有投稿记录，本站收录全部由站长人工审核。
          </p>
        ) : (
          <div className="mt-3 divide-y divide-border/50">
            {submissions.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="min-w-0 max-w-[280px] truncate text-[13px] text-foreground">
                  {item.name}
                </span>
                {item.category && (
                  <span className="rounded-[3px] bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {item.category}
                  </span>
                )}
                <span
                  className={cn(
                    "rounded-[3px] px-1.5 py-0.5 text-[10px]",
                    STATUS_LABEL[item.status]?.tone
                  )}
                >
                  {STATUS_LABEL[item.status]?.text}
                </span>
                {PAY_LABEL[item.paymentStatus] && (
                  <span className="text-[10px] text-muted-foreground">
                    {PAY_LABEL[item.paymentStatus]}
                  </span>
                )}
                <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                  {item.createTime ? item.createTime.slice(0, 10) : "—"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}


