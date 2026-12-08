import Link from "next/link";
import { ShieldAlert } from "lucide-react";

/** 后台 403 边界：forbidden() 抛出的访问拦截会渲染这个页面（HTTP 状态 403）。 */
export default function AdminForbidden() {
  return (
    <div className="pt-10">
      <div className="mx-auto max-w-md rounded-2xl border border-border/70 bg-card p-8 text-center card-shadow">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <ShieldAlert className="size-6" />
        </span>
        <h1 className="mt-4 text-base font-semibold text-foreground">403 · 无访问权限</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          管理后台仅白名单管理员账号可访问，请使用管理员账号登录后再试。
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex items-center gap-1 rounded-full gradient-brand px-4 py-2 text-xs text-white shadow-[0_10px_22px_-12px_rgba(241,64,75,0.7)]"
        >
          去登录
        </Link>
      </div>
    </div>
  );
}
