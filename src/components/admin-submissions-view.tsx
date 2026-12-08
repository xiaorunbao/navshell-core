"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Loader2,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyHint } from "@/components/empty-hint";
import { cn } from "@/lib/utils";
import type { PaymentStatus, SubmissionRecord, SubmissionStatus } from "@/lib/submissions";

const STATUS_META: Record<SubmissionStatus, { label: string; className: string }> = {
  pending_payment: {
    label: "待支付",
    className: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  pending_review: {
    label: "待审核",
    className: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  live: { label: "已上线", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  expired: { label: "已到期", className: "bg-muted text-muted-foreground" },
  rejected: { label: "已驳回", className: "bg-muted text-muted-foreground" },
};

const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  not_required: "无需付费",
  unpaid: "待支付",
  paid: "已支付",
  refunded: "已退款",
};

const STATUS_ORDER: SubmissionStatus[] = [
  "pending_payment",
  "pending_review",
  "live",
  "expired",
  "rejected",
];

function formatDateTime(iso?: string | null) {
  if (!iso) return "-";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("zh-CN", { hour12: false });
}

/** 剩余天数：负数表示已过期（临期列表里仍然列出来，方便一键复活）。 */
function daysLeft(iso?: string | null) {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

type PaymentConfig = { enabled: boolean; amount: string | null; currency: string };

export function AdminSubmissionsView({ adminName }: { adminName: string }) {
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [expiring, setExpiring] = useState<SubmissionRecord[]>([]);
  const [payment, setPayment] = useState<PaymentConfig>({ enabled: false, amount: null, currency: "CNY" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SubmissionRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const applyData = (data: {
    ok: boolean;
    submissions?: SubmissionRecord[];
    expiring?: SubmissionRecord[];
    payment?: PaymentConfig;
    error?: string;
  }) => {
    if (!data.ok) {
      setError(data.error ?? "加载失败");
      return;
    }
    setSubmissions(data.submissions ?? []);
    setExpiring(data.expiring ?? []);
    if (data.payment) setPayment(data.payment);
  };

  const load = async (options: { silent?: boolean } = {}) => {
    try {
      const res = await fetch("/api/submissions", { cache: "no-store" });
      applyData(await res.json());
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      if (!options.silent) setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  /** 统一的动作调用：接口失败一律显式报错，不吞。 */
  const act = async (id: string, url: string, body: Record<string, unknown>) => {
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "操作失败");
        return false;
      }
      await load({ silent: true });
      return true;
    } catch {
      setError("网络异常，请稍后重试");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    const acc = { pending_payment: 0, pending_review: 0, live: 0, expiring: expiring.length };
    for (const item of submissions) {
      if (item.status === "pending_payment") acc.pending_payment += 1;
      if (item.status === "pending_review") acc.pending_review += 1;
      if (item.status === "live") acc.live += 1;
    }
    return acc;
  }, [submissions, expiring.length]);

  return (
    <div className="space-y-4 pt-4">
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-card p-5 card-shadow">
        <span className="flex size-9 items-center justify-center rounded-xl gradient-brand-violet text-white ring-1 ring-white/20">
          <FileCheck2 className="size-4" />
        </span>
        <div>
          <h1 className="text-base font-semibold text-foreground">投稿审核与收录管理</h1>
          <p className="text-[11px] text-muted-foreground">
            管理员：{adminName} · 付费环节
            {payment.enabled ? (
              <span className="text-emerald-600 dark:text-emerald-400">
                已开启（¥{payment.amount ?? "0.00"}，人工收款）
              </span>
            ) : (
              <span className="text-muted-foreground">已关闭</span>
            )}
          </p>
        </div>
        <button
          onClick={() => load()}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-border/70 px-3 py-1.5 text-[11px] text-muted-foreground transition hover:text-brand"
        >
          <RefreshCw className="size-3" />
          刷新
        </button>
      </section>

      {/* 状态水位：一眼看到还有多少单在等钱 / 等审 / 快到期 */}
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "待支付", value: counts.pending_payment, tone: "text-amber-600 dark:text-amber-400" },
          { label: "待审核", value: counts.pending_review, tone: "text-amber-600 dark:text-amber-400" },
          { label: "已上线", value: counts.live, tone: "text-emerald-600 dark:text-emerald-400" },
          { label: "30 天内到期", value: counts.expiring, tone: "text-brand" },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-border/70 bg-card px-3 py-2.5 card-shadow">
            <p className="text-[10px] text-muted-foreground">{item.label}</p>
            <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", item.tone)}>{item.value}</p>
          </div>
        ))}
      </section>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[11px] text-destructive">{error}</p>
      )}

      {/* 临期 / 已到期：一键延期或下架，按到期时间升序 */}
      <section className="rounded-2xl border border-border/70 bg-card p-4 card-shadow sm:p-5">
        <div className="flex items-center gap-2">
          <CalendarClock className="size-4 text-brand" />
          <h2 className="text-sm font-semibold text-foreground">30 天内到期</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            {expiring.length} 单
          </span>
        </div>
        {expiring.length === 0 ? (
          <p className="mt-3 text-[11px] text-muted-foreground">暂无临期收录，收录单默认 30 天有效期。</p>
        ) : (
          <div className="mt-3 space-y-2">
            {expiring.map((item) => {
              const left = daysLeft(item.expireAt);
              return (
                <div
                  key={`exp-${item.id}`}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/40 px-3 py-2"
                >
                  <span className="text-xs font-medium text-foreground">{item.name}</span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                    {left !== null && left >= 0 ? `剩 ${left} 天` : `已过期 ${Math.abs(left ?? 0)} 天`}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{formatDateTime(item.expireAt)}</span>
                  <div className="ml-auto flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={busyId === item.id}
                      onClick={() => act(item.id, `/api/submissions/${item.id}/listing`, { action: "extend", days: 30 })}
                      className="rounded-full"
                    >
                      延期 30 天
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={busyId === item.id}
                      onClick={() => act(item.id, `/api/submissions/${item.id}/listing`, { action: "expire", note: "后台下架（临期处理）" })}
                      className="rounded-full"
                    >
                      下架
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {loading ? (
        <p className="py-10 text-center text-xs text-muted-foreground">加载投稿列表…</p>
      ) : submissions.length === 0 ? (
        <EmptyHint text="暂无投稿，提交收录后会出现在这里" />
      ) : (
        <div className="space-y-3">
          {[...submissions]
            .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
            .map((item) => {
              const status = STATUS_META[item.status];
              const busy = busyId === item.id;
              const history = (item.statusHistory ?? []).slice(-3);
              return (
                <article key={item.id} className="rounded-2xl border border-border/70 bg-card p-4 card-shadow sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-foreground">{item.name}</h2>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px]", status.className)}>
                      {status.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                      <Wallet className="size-3" />
                      {PAYMENT_LABEL[item.paymentStatus]}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-brand hover:underline"
                    >
                      {item.url}
                      <ExternalLink className="size-3" />
                    </a>
                  </div>

                  {item.description && (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                  )}

                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                    {item.category && <span className="text-brand">#{item.category}</span>}
                    {item.contact && <span>联系方式：{item.contact}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" />
                      提交 {formatDateTime(item.createTime)}
                    </span>
                    {item.paymentOrderNo && <span>订单号 {item.paymentOrderNo}</span>}
                    {item.paymentAmount !== null && <span>金额 ¥{item.paymentAmount.toFixed(2)}</span>}
                    {item.expireAt && <span>到期 {formatDateTime(item.expireAt)}</span>}
                  </div>

                  {item.status === "rejected" && item.rejectReason && (
                    <p className="mt-2 rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
                      驳回原因：{item.rejectReason}
                    </p>
                  )}

                  {/* 状态流转审计：后台每一次点击都留痕，便于对账与追责 */}
                  {history.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-[10px] text-muted-foreground">
                      {history.map((entry, index) => (
                        <li key={`${item.id}-h${index}`} className="tabular-nums">
                          {formatDateTime(entry.at)} · {STATUS_META[entry.to]?.label ?? entry.to}
                          {entry.note ? ` · ${entry.note}` : ""} · {entry.by}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                    {item.status === "pending_payment" && (
                      <Button
                        size="xs"
                        disabled={busy}
                        onClick={() => act(item.id, `/api/submissions/${item.id}/pay`, { note: "后台确认收款" })}
                        className="inline-flex items-center gap-1 rounded-full gradient-brand px-3.5 text-white"
                      >
                        {busy ? <Loader2 className="size-3 animate-spin" /> : <Wallet className="size-3" />}
                        确认收款（标记已付）
                      </Button>
                    )}
                    {item.status === "pending_review" && (
                      <Button
                        size="xs"
                        disabled={busy}
                        onClick={() => act(item.id, `/api/submissions/${item.id}/review`, { action: "approve" })}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 text-white hover:bg-emerald-500"
                      >
                        {busy ? <Loader2 className="size-3 animate-spin" /> : <CheckCircle2 className="size-3" />}
                        通过并上线 30 天
                      </Button>
                    )}
                    {(item.status === "pending_payment" || item.status === "pending_review") && (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(item);
                          setRejectReason("");
                        }}
                        className="inline-flex items-center gap-1 rounded-full"
                      >
                        <Ban className="size-3" />
                        驳回
                      </Button>
                    )}
                    {(item.status === "live" || item.status === "expired") && (
                      <>
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={busy}
                          onClick={() => act(item.id, `/api/submissions/${item.id}/listing`, { action: "extend", days: 30 })}
                          className="rounded-full"
                        >
                          延期 30 天
                        </Button>
                        {item.status === "live" && (
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busy}
                            onClick={() => act(item.id, `/api/submissions/${item.id}/listing`, { action: "expire" })}
                            className="rounded-full"
                          >
                            下架
                          </Button>
                        )}
                      </>
                    )}
                  </div>

                  {rejectTarget?.id === item.id && (
                    <div className="mt-3 rounded-xl border border-border/70 bg-muted/30 p-3">
                      <label className="text-[11px] font-medium text-foreground">驳回原因（选填）</label>
                      <textarea
                        value={rejectReason}
                        onChange={(event) => setRejectReason(event.target.value)}
                        placeholder="说明未收录的原因，便于投稿人修改后重新提交"
                        className="mt-1.5 h-16 w-full resize-none rounded-lg border border-border/70 bg-card px-3 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                      />
                      <div className="mt-2 flex items-center gap-2">
                        <Button
                          size="xs"
                          disabled={busy}
                          onClick={async () => {
                            const ok = await act(item.id, `/api/submissions/${item.id}/review`, {
                              action: "reject",
                              reason: rejectReason,
                            });
                            if (ok) setRejectTarget(null);
                          }}
                          className="rounded-full gradient-brand px-3.5 text-white"
                        >
                          确认驳回
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setRejectTarget(null);
                            setRejectReason("");
                          }}
                          className="rounded-full"
                        >
                          取消
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
        </div>
      )}
    </div>
  );
}
