"use client";

import { useEffect, useState } from "react";

type AdminCommentRow = {
  id: string;
  siteId: string;
  siteName: string | null;
  nickname: string;
  content: string;
  likeCount: number;
  status: number;
  createTime: string | null;
};

type Counts = { visible: number; hidden: number };

type CommentsResponse = {
  ok: boolean;
  items?: AdminCommentRow[];
  counts?: Counts;
  error?: string;
};

/** 列表接口的统一取数：初始加载与手动刷新共用。 */
async function fetchComments(): Promise<CommentsResponse> {
  const res = await fetch("/api/admin/comments", { cache: "no-store" });
  return (await res.json()) as CommentsResponse;
}

const btn =
  "rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition hover:text-foreground disabled:opacity-50";

/** 后台「评论审核」：现状提交即展示，这里做兜底治理——隐藏/恢复/删除。 */
export function AdminCommentsView({ adminName }: { adminName: string }) {
  const [items, setItems] = useState<AdminCommentRow[]>([]);
  const [counts, setCounts] = useState<Counts>({ visible: 0, hidden: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // 不在这里做同步 setState（loading 初值就是 true），避免 set-state-in-effect 告警
  async function load() {
    try {
      const data = await fetchComments();
      if (!data.ok) throw new Error(data.error ?? "加载失败");
      setItems(data.items ?? []);
      setCounts(data.counts ?? { visible: 0, hidden: 0 });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    // 初始加载内联（与 admin-settings-view 同款写法）：setState 都在 await 之后
    (async () => {
      try {
        const data = await fetchComments();
        if (!alive) return;
        if (!data.ok) throw new Error(data.error ?? "加载失败");
        setItems(data.items ?? []);
        setCounts(data.counts ?? { visible: 0, hidden: 0 });
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : "加载失败");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function act(id: string, action: "hide" | "show" | "delete") {
    // 删除是软删但前台立即可不见，给一次确认防手滑
    if (action === "delete" && !window.confirm("确认删除该评论？前台与管理列表都不再显示。")) {
      return;
    }
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, operator: adminName }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "操作失败");
      setNotice(
        action === "hide" ? "已隐藏" : action === "show" ? "已恢复展示" : "已删除"
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground">评论审核</h1>
          <p className="mt-1 text-[11px] text-muted-foreground">
            管理员：{adminName} · 可见 {counts.visible} · 已隐藏 {counts.hidden} ·
            隐藏即时生效，删除为软删留底
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          disabled={loading}
          className={btn}
        >
          {loading ? "刷新中…" : "刷新"}
        </button>
      </div>

      {notice && <p className="mt-3 text-xs text-emerald-600">{notice}</p>}
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {loading && <p className="mt-6 text-xs text-muted-foreground">加载中…</p>}

      {!loading && !items.length && (
        <p className="mt-6 text-xs text-muted-foreground">还没有评论。</p>
      )}

      {!loading && items.length > 0 && (
        <div className="mt-5 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">评论</th>
                <th className="px-3 py-2 font-medium">站点</th>
                <th className="px-3 py-2 font-medium">状态</th>
                <th className="px-3 py-2 font-medium">时间</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-t border-border/60 align-top">
                  <td className="max-w-[360px] px-3 py-2">
                    <p className="font-medium text-foreground">{row.nickname}</p>
                    <p className="mt-0.5 break-words text-muted-foreground">{row.content}</p>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{row.siteName ?? row.siteId}</td>
                  <td className="px-3 py-2">
                    {Number(row.status) === 1 ? (
                      <span className="text-emerald-600">可见</span>
                    ) : (
                      <span className="text-amber-600">已隐藏</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                    {row.createTime ? row.createTime.slice(0, 16).replace("T", " ") : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <div className="flex gap-1.5">
                      {Number(row.status) === 1 ? (
                        <button
                          type="button"
                          className={btn}
                          disabled={busyId === row.id}
                          onClick={() => act(row.id, "hide")}
                        >
                          隐藏
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={btn}
                          disabled={busyId === row.id}
                          onClick={() => act(row.id, "show")}
                        >
                          恢复
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${btn} hover:text-red-600`}
                        disabled={busyId === row.id}
                        onClick={() => act(row.id, "delete")}
                      >
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
