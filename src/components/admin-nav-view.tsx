"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Loader2, Plus, RotateCw, Save, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SiteRow = {
  id: string;
  slug: string;
  name: string;
  url: string;
  description: string | null;
  status: number;
  sort: number;
  isHot: number;
  views: number;
  likes: number;
};

type Draft = {
  id?: string;
  slug: string;
  name: string;
  url: string;
  description: string;
  status: number;
  sort: number;
  isHot: number;
};

const EMPTY_DRAFT: Draft = { slug: "", name: "", url: "", description: "", status: 1, sort: 0, isHot: 0 };
const TABS = [
  { key: "sites", label: "站点" },
  { key: "categories", label: "分类" },
  { key: "blocks", label: "区块" },
  { key: "tags", label: "标签" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const inputClass =
  "h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary";

/** 管理端外壳：顶部页签 + 内容区，站点和分类/区块/标签分两套面板。 */
export function AdminNavView({ adminName }: { adminName: string }) {
  const [tab, setTab] = useState<TabKey>("sites");

  return (
    <div className="pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-foreground">内容管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">当前管理员：{adminName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/submissions"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            投稿审核 →
          </Link>
          <Link
            href="/admin/comments"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            评论审核 →
          </Link>
          <Link
            href="/admin/orders"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            订单台账 →
          </Link>
          <Link
            href="/admin/leads"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            样品线索 →
          </Link>
          <Link
            href="/admin/funnel"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            获客漏斗 →
          </Link>
          <Link
            href="/admin/settings"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            站点设置 →
          </Link>
          <Link
            href="/admin/ads"
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            广告管理 →
          </Link>
        </div>
      </div>

      <div className="mt-5 flex gap-2 border-b border-border pb-2">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "rounded-full px-3 py-1 text-xs transition",
              tab === item.key
                ? "gradient-brand text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "sites" ? <SitesPanel /> : <TaxonomyPanel kind={tab} />}
      </div>
    </div>
  );
}

function SitesPanel() {
  const [items, setItems] = useState<SiteRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async (nextPage = page, keyword = q) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/sites?q=${encodeURIComponent(keyword)}&page=${nextPage}&size=20`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "查询失败");
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "查询失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // setState 全在 await 之后，内联 async IIFE 规避 react-hooks/set-state-in-effect
    (async () => {
      try {
        const res = await fetch(`/api/admin/sites?q=&page=0&size=20`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error ?? "查询失败");
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setPage(0);
      } catch (err) {
        setError(err instanceof Error ? err.message : "查询失败");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const submit = async (action: string, payload: Record<string, unknown>) => {
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "操作失败");
      setNotice(action === "delete" ? "已删除" : "已保存");
      setDraft(null);
      await load(page, q);
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setSaving(false);
    }
  };

  const importCsv = async (file: File) => {
    setSaving(true);
    setNotice("");
    try {
      const csv = await file.text();
      const res = await fetch("/api/admin/sites/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 207) throw new Error(data.error ?? "导入失败");
      setNotice(
        `导入完成：新增 ${data.inserted}，更新 ${data.updated}，失败 ${data.errors?.length ?? 0}`
      );
      if (data.errors?.length) setError(data.errors.slice(0, 5).join("；"));
      await load(0, q);
    } catch (err) {
      setError(err instanceof Error ? err.message : "导入失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && void load(0, q)}
          placeholder="搜索名称 / slug / 地址"
          className={cn(inputClass, "max-w-60")}
        />
        <Button size="sm" variant="outline" onClick={() => void load(0, q)}>
          搜索
        </Button>
        <Button size="sm" onClick={() => setDraft({ ...EMPTY_DRAFT })}>
          <Plus className="mr-1 size-4" /> 新建站点
        </Button>
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload className="mr-1 size-4" /> 导入 CSV
        </Button>
        <a
          href="/api/admin/sites/export"
          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
        >
          <Download className="mr-1 size-4" /> 导出 CSV
        </a>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importCsv(file);
            event.target.value = "";
          }}
        />
      </div>

      {notice ? <p className="mt-3 text-xs text-emerald-600">{notice}</p> : null}
      {error ? <p className="mt-3 text-xs text-destructive">{error}</p> : null}

      {draft ? (
        <SiteForm
          draft={draft}
          saving={saving}
          onChange={setDraft}
          onCancel={() => setDraft(null)}
          onSave={() => void submit("save", draft)}
        />
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[880px] text-left text-xs">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-3 py-2">名称 / slug</th>
              <th className="px-3 py-2">地址</th>
              <th className="px-3 py-2">排序</th>
              <th className="px-3 py-2">状态</th>
              <th className="px-3 py-2">热度</th>
              <th className="px-3 py-2">操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-border/60">
                <td className="px-3 py-2">
                  <div className="font-medium text-foreground">{item.name}</div>
                  <div className="text-[11px] text-muted-foreground">{item.slug}</div>
                </td>
                <td className="max-w-64 truncate px-3 py-2 text-muted-foreground">{item.url}</td>
                <td className="px-3 py-2">{item.sort}</td>
                <td className="px-3 py-2">
                  <span className={item.status ? "text-emerald-600" : "text-muted-foreground"}>
                    {item.status ? "已上架" : "已下架"}
                  </span>
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  浏览 {item.views} / 赞 {item.likes}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="text-primary hover:underline"
                      onClick={() => setDraft(toDraft(item))}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground"
                      onClick={() => void submit("status", { id: item.id, status: item.status ? 0 : 1 })}
                    >
                      {item.status ? "下架" : "上架"}
                    </button>
                    <button
                      type="button"
                      className="text-destructive hover:underline"
                      onClick={() => window.confirm(`确认删除「${item.name}」？`) && void submit("delete", { id: item.id })}
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!items.length && !loading ? (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">
                  暂无站点
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span>
          共 {total} 条，第 {page + 1} 页
        </span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 0 || loading} onClick={() => void load(page - 1, q)}>
            上一页
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading || (page + 1) * 20 >= total}
            onClick={() => void load(page + 1, q)}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function toDraft(row: SiteRow): Draft {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    url: row.url,
    description: row.description ?? "",
    status: row.status,
    sort: row.sort,
    isHot: row.isHot,
  };
}

function SiteForm({
  draft,
  saving,
  onChange,
  onCancel,
  onSave,
}: {
  draft: Draft;
  saving: boolean;
  onChange: (next: Draft) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value });
  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">{draft.id ? "编辑站点" : "新建站点"}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-muted-foreground">
          名称
          <input className={cn(inputClass, "mt-1")} value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </label>
        <label className="text-xs text-muted-foreground">
          slug（详情页地址）
          <input className={cn(inputClass, "mt-1")} value={draft.slug} onChange={(e) => set("slug", e.target.value)} />
        </label>
        <label className="text-xs text-muted-foreground sm:col-span-2">
          地址
          <input className={cn(inputClass, "mt-1")} value={draft.url} onChange={(e) => set("url", e.target.value)} />
        </label>
        <label className="text-xs text-muted-foreground sm:col-span-2">
          简介
          <textarea
            className="mt-1 min-h-20 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
            value={draft.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </label>
        <div className="flex gap-3">
          <label className="text-xs text-muted-foreground">
            排序
            <input
              type="number"
              className={cn(inputClass, "mt-1")}
              value={draft.sort}
              onChange={(e) => set("sort", Number(e.target.value))}
            />
          </label>
          <label className="flex items-center gap-2 pt-5 text-xs text-muted-foreground">
            <input type="checkbox" checked={!!draft.status} onChange={(e) => set("status", e.target.checked ? 1 : 0)} />
            上架
          </label>
          <label className="flex items-center gap-2 pt-5 text-xs text-muted-foreground">
            <input type="checkbox" checked={!!draft.isHot} onChange={(e) => set("isHot", e.target.checked ? 1 : 0)} />
            热门
          </label>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button size="sm" disabled={saving} onClick={onSave}>
          <Save className="mr-1 size-4" /> 保存
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel}>
          取消
        </Button>
      </div>
    </div>
  );
}

type FieldKind = "text" | "number" | "check";
type FieldDef = { key: string; label: string; kind: FieldKind };

const FIELDS: Record<Exclude<TabKey, "sites">, FieldDef[]> = {
  categories: [
    { key: "name", label: "名称", kind: "text" },
    { key: "slug", label: "slug", kind: "text" },
    { key: "sort", label: "排序", kind: "number" },
    { key: "yn", label: "启用", kind: "check" },
  ],
  blocks: [
    { key: "title", label: "标题", kind: "text" },
    { key: "blockKey", label: "blockKey", kind: "text" },
    { key: "surface", label: "位置", kind: "text" },
    { key: "layout", label: "布局", kind: "text" },
    { key: "limit", label: "条数", kind: "number" },
    { key: "status", label: "启用", kind: "check" },
    { key: "sort", label: "排序", kind: "number" },
  ],
  tags: [
    { key: "name", label: "名称", kind: "text" },
    { key: "slug", label: "slug", kind: "text" },
    { key: "sort", label: "排序", kind: "number" },
    { key: "yn", label: "启用", kind: "check" },
  ],
};

/** 分类 / 区块 / 标签的通用编辑表：字段少，直接行内改，保存时只提交改动行。 */
function TaxonomyPanel({ kind }: { kind: Exclude<TabKey, "sites"> }) {
  const fields = FIELDS[kind];
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async (keyword = q) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/taxonomy/${kind}?q=${encodeURIComponent(keyword)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "查询失败");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "查询失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // kind 变化时重新拉取；setState 全在 await 后，内联 async IIFE 规避 set-state-in-effect
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/admin/taxonomy/${kind}?q=`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error ?? "查询失败");
        setItems(data.items ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "查询失败");
      } finally {
        setLoading(false);
      }
    })();
  }, [kind]);

  const patchRow = (id: string, key: string, value: unknown) => {
    setItems((prev) => prev.map((row) => (row.id === id ? { ...row, [key]: value } : row)));
  };

  const save = async (row: Record<string, unknown>) => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/taxonomy/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "保存失败");
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && void load(q)}
          placeholder={kind === "blocks" ? "搜索标题 / blockKey" : "搜索名称"}
          className={cn(inputClass, "max-w-56")}
        />
        <Button size="sm" variant="outline" onClick={() => void load(q)}>
          搜索
        </Button>
        <Button size="sm" onClick={() => setDraft({})}>
          <Plus className="mr-1 size-4" /> 新增
        </Button>
        <Button size="sm" variant="outline" onClick={() => void load(q)}>
          <RotateCw className="mr-1 size-4" /> 刷新
        </Button>
        {loading ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
      </div>
      {error ? <p className="mt-3 text-xs text-destructive">{error}</p> : null}

      {draft ? (
        <div className="mt-4 rounded-xl border border-border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {fields.map((field) => (
              <FieldInput
                key={field.key}
                field={field}
                value={draft[field.key]}
                onChange={(value) => setDraft({ ...draft, [field.key]: value })}
              />
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" disabled={saving} onClick={() => void save(draft)}>
              保存
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDraft(null)}>
              取消
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              {fields.map((field) => (
                <th key={field.key} className="px-3 py-2">
                  {field.label}
                </th>
              ))}
              <th className="px-3 py-2">操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={String(row.id)} className="border-t border-border/60">
                {fields.map((field) => (
                  <td key={field.key} className="px-3 py-2">
                    <FieldInput
                      field={field}
                      value={row[field.key]}
                      onChange={(value) => patchRow(String(row.id), field.key, value)}
                    />
                  </td>
                ))}
                <td className="px-3 py-2">
                  <button type="button" className="text-primary hover:underline" onClick={() => void save(row)}>
                    保存
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  if (field.kind === "check") {
    return (
      <input
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onChange(event.target.checked ? 1 : 0)}
      />
    );
  }
  return (
    <input
      type={field.kind === "number" ? "number" : "text"}
      className={inputClass}
      value={String(value ?? "")}
      onChange={(event) =>
        onChange(field.kind === "number" ? Number(event.target.value) : event.target.value)
      }
    />
  );
}
