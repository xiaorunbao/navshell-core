"use client";

import { useEffect, useState } from "react";
import type { NavAdRow } from "@/lib/admin-ads";

/** 表单默认值：首页热门位 + 立即投递。 */
const EMPTY_FORM = {
  id: "",
  position: "home_top",
  title: "",
  image: "",
  url: "",
  startAt: "",
  endAt: "",
  status: 1,
  sort: 0,
};

type AdForm = typeof EMPTY_FORM;

const POSITIONS: { value: string; label: string }[] = [
  { value: "home_top", label: "首页热门卡" },
  { value: "right_rail", label: "右侧栏（预留）" },
  { value: "detail_side", label: "详情页侧栏（预留）" },
];

const inputClass =
  "h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary";

/** 后台「广告管理」：nav_ad 的新建 / 编辑 / 停投 / 软删，首页热门卡实时消费。 */
export function AdminAdsView({ adminName }: { adminName: string }) {
  const [ads, setAds] = useState<NavAdRow[]>([]);
  const [form, setForm] = useState<AdForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/ads", { cache: "no-store" });
        const data = (await res.json()) as { ok: boolean; ads?: NavAdRow[]; error?: string };
        if (!alive) return;
        if (!data.ok) throw new Error(data.error ?? "读取失败");
        setAds(data.ads ?? []);
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : "读取失败");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function refresh() {
    const res = await fetch("/api/admin/ads", { cache: "no-store" });
    const data = (await res.json()) as { ok: boolean; ads?: NavAdRow[] };
    if (data.ok) setAds(data.ads ?? []);
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "保存失败");
      setNotice(form.id ? "广告已更新，前台热门卡即时生效" : "广告已创建，前台热门卡即时生效");
      setForm(EMPTY_FORM);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/ads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "删除失败");
      setNotice("广告已删除");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    }
  }

  function edit(ad: NavAdRow) {
    setForm({
      id: ad.id,
      position: ad.position,
      title: ad.title,
      image: ad.image ?? "",
      url: ad.url ?? "",
      startAt: ad.startAt ? String(ad.startAt).slice(0, 16).replace(" ", "T") : "",
      endAt: ad.endAt ? String(ad.endAt).slice(0, 16).replace(" ", "T") : "",
      status: ad.status,
      sort: ad.sort,
    });
    setNotice("");
    setError("");
  }

  return (
    <div className="pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-foreground">广告管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            当前管理员：{adminName} · 前台首页热门卡只展示「在投 + 时间窗内」的广告
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={loading || saving || !form.title || !form.url}
          className="rounded-full gradient-brand px-4 py-1.5 text-xs text-white disabled:opacity-50"
        >
          {saving ? "保存中…" : form.id ? "更新广告" : "新建广告"}
        </button>
      </div>

      {notice && <p className="mt-3 text-xs text-emerald-600">{notice}</p>}
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {loading && <p className="mt-6 text-xs text-muted-foreground">加载中…</p>}

      {!loading && (
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          {/* 左：编辑表单（编辑时带取消按钮） */}
          <section className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-foreground">
                {form.id ? "编辑广告" : "新建广告"}
              </h2>
              {form.id && (
                <button
                  type="button"
                  onClick={() => setForm(EMPTY_FORM)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  取消编辑
                </button>
              )}
            </div>
            <label className="block">
              <span className="text-xs text-muted-foreground">投放位</span>
              <select
                value={form.position}
                onChange={(event) => setForm((prev) => ({ ...prev, position: event.target.value }))}
                className={`mt-1 ${inputClass}`}
              >
                {POSITIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-muted-foreground">广告标题（必填）</span>
              <input
                value={form.title}
                maxLength={128}
                placeholder="如：限时特惠 · 云服务器"
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                className={`mt-1 ${inputClass}`}
              />
            </label>
            <label className="block">
              <span className="text-xs text-muted-foreground">跳转链接（必填，http/https）</span>
              <input
                value={form.url}
                placeholder="https://example.com"
                onChange={(event) => setForm((prev) => ({ ...prev, url: event.target.value }))}
                className={`mt-1 ${inputClass}`}
              />
            </label>
            <label className="block">
              <span className="text-xs text-muted-foreground">图标地址（留空显示「广告」徽标）</span>
              <input
                value={form.image}
                placeholder="https://…/logo.png"
                onChange={(event) => setForm((prev) => ({ ...prev, image: event.target.value }))}
                className={`mt-1 ${inputClass}`}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-muted-foreground">开始时间（留空立即）</span>
                <input
                  type="datetime-local"
                  value={form.startAt}
                  onChange={(event) => setForm((prev) => ({ ...prev, startAt: event.target.value }))}
                  className={`mt-1 ${inputClass}`}
                />
              </label>
              <label className="block">
                <span className="text-xs text-muted-foreground">结束时间（留空永久）</span>
                <input
                  type="datetime-local"
                  value={form.endAt}
                  onChange={(event) => setForm((prev) => ({ ...prev, endAt: event.target.value }))}
                  className={`mt-1 ${inputClass}`}
                />
              </label>
            </div>
            <div className="flex gap-3">
              <label className="block flex-1">
                <span className="text-xs text-muted-foreground">排序值（小的在前）</span>
                <input
                  type="number"
                  value={form.sort}
                  onChange={(event) => setForm((prev) => ({ ...prev, sort: Number(event.target.value) || 0 }))}
                  className={`mt-1 ${inputClass}`}
                />
              </label>
              <label className="block flex-1">
                <span className="text-xs text-muted-foreground">状态</span>
                <select
                  value={form.status}
                  onChange={(event) => setForm((prev) => ({ ...prev, status: Number(event.target.value) }))}
                  className={`mt-1 ${inputClass}`}
                >
                  <option value={1}>在投</option>
                  <option value={0}>停投</option>
                </select>
              </label>
            </div>
          </section>

          {/* 右：广告列表 */}
          <section>
            <h2 className="text-sm font-medium text-foreground">
              全部广告（{ads.length}）
            </h2>
            {!ads.length && (
              <p className="mt-3 text-xs text-muted-foreground">还没有广告。新建后首页热门卡会自动用广告补齐空位。</p>
            )}
            <div className="mt-3 space-y-2">
              {ads.map((ad) => (
                <div
                  key={ad.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2"
                >
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {POSITIONS.find((item) => item.value === ad.position)?.label ?? ad.position}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs text-foreground">{ad.title}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      ad.status === 1 ? "bg-emerald-50 text-emerald-600" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {ad.status === 1 ? "在投" : "停投"}
                  </span>
                  <button type="button" onClick={() => edit(ad)} className="text-xs text-brand hover:underline">
                    编辑
                  </button>
                  <button type="button" onClick={() => remove(ad.id)} className="text-xs text-red-500 hover:underline">
                    删除
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
