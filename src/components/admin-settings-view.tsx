"use client";

import { useEffect, useMemo, useState } from "react";
import type { NavSettings } from "@/lib/settings-shared";

type RawSetting = { keyName: string; value: string | null; remark: string | null };

/** 表单分组：顺序即页面展示顺序，字段 key 对应 nav_setting.keyName。 */
const GROUPS: {
  title: string;
  fields: { key: string; label: string; type?: "text" | "textarea" | "toggle" | "number" }[];
}[] = [
  {
    title: "品牌",
    fields: [
      { key: "brand.name", label: "品牌名" },
      { key: "brand.upper", label: "品牌大写（登录页标签）" },
      { key: "brand.title", label: "首页标题" },
      { key: "brand.description", label: "品牌简介", type: "textarea" },
      { key: "brand.credit", label: "页脚署名（留空不展示）" },
      { key: "brand.logo", label: "浅色字标路径" },
      { key: "brand.logoDark", label: "深色字标路径" },
      { key: "theme.primary", label: "主题主色（#RRGGBB）" },
    ],
  },
  {
    title: "站点",
    fields: [
      { key: "site.url", label: "站点根地址" },
      { key: "site.icp", label: "备案号（留空不渲染）" },
      { key: "site.icpLink", label: "备案号外链" },
      { key: "license.domain", label: "授权域名（留空=开源版放行；填写后非授权域名 403）" },
    ],
  },
  {
    title: "付费收录",
    fields: [
      { key: "payment.enabled", label: "付费开关（开启后投稿先生成待支付订单）", type: "toggle" },
      { key: "payment.amount", label: "付费价格（元）", type: "number" },
      { key: "payment.payee", label: "收款方（微信号/支付宝账号/户名）" },
      { key: "payment.qr", label: "收款码图片地址（https:// 或 /images/xxx.png）" },
    ],
  },
  {
    title: "数据订阅定价",
    fields: [
      { key: "pricing.sku.standard", label: "标准数据包（元／一次性）", type: "number" },
      { key: "pricing.sku.subscribe", label: "年度订阅（元／年）", type: "number" },
      { key: "pricing.sku.custom", label: "定制采集（元／300 条起）", type: "number" },
      { key: "pricing.sku.deploy", label: "代部署（元／次）", type: "number" },
    ],
  },
];

const inputClass =
  "h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary";

const toggleClass =
  "rounded-full px-3 py-1 text-xs transition border border-border";

/** 后台「站点设置」：读写 nav_setting，保存后服务端 revalidateTag 立即生效。 */
export function AdminSettingsView({ adminName }: { adminName: string }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const dirty = useMemo(() => Object.keys(values).length > 0, [values]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/settings", { cache: "no-store" });
        const data = (await res.json()) as {
          ok: boolean;
          raw?: RawSetting[];
          resolved?: NavSettings;
        };
        if (!alive) return;
        if (!data.ok) throw new Error("读取失败");
        // 以库里的原始键值为准；库里没种的键先给空串，placeholder 兜住
        const next: Record<string, string> = {};
        const nextRemarks: Record<string, string> = {};
        for (const row of data.raw ?? []) {
          next[row.keyName] = row.value ?? "";
          if (row.remark) nextRemarks[row.keyName] = row.remark;
        }
        setValues(next);
        setRemarks(nextRemarks);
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

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; updated?: number };
      if (!data.ok) throw new Error(data.error ?? "保存失败");
      setNotice(`已保存 ${data.updated ?? 0} 项，前台即时生效`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-foreground">站点设置</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            当前管理员：{adminName} · 保存后写入 nav_setting 并即时失效缓存
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={loading || saving || !dirty}
          className="rounded-full gradient-brand px-4 py-1.5 text-xs text-white disabled:opacity-50"
        >
          {saving ? "保存中…" : "保存全部"}
        </button>
      </div>

      {notice && <p className="mt-3 text-xs text-emerald-600">{notice}</p>}
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {loading && <p className="mt-6 text-xs text-muted-foreground">加载中…</p>}

      {!loading && (
        <div className="mt-5 space-y-6">
          {GROUPS.map((group) => (
            <section key={group.title}>
              <h2 className="text-sm font-medium text-foreground">{group.title}</h2>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {group.fields.map((field) => (
                  <label key={field.key} className="block">
                    <span className="text-xs text-muted-foreground">{field.label}</span>
                    {field.type === "toggle" ? (
                      <span className="mt-1 flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setValues((prev) => ({ ...prev, [field.key]: "true" }))
                          }
                          className={`${toggleClass} ${
                            values[field.key] === "true"
                              ? "gradient-brand text-white"
                              : "text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          开启
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setValues((prev) => ({ ...prev, [field.key]: "false" }))
                          }
                          className={`${toggleClass} ${
                            values[field.key] !== "true"
                              ? "gradient-brand text-white"
                              : "text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          关闭
                        </button>
                      </span>
                    ) : field.type === "textarea" ? (
                      <textarea
                        value={values[field.key] ?? ""}
                        rows={3}
                        onChange={(event) =>
                          setValues((prev) => ({ ...prev, [field.key]: event.target.value }))
                        }
                        className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary"
                      />
                    ) : (
                      <input
                        value={values[field.key] ?? ""}
                        type={field.type === "number" ? "number" : "text"}
                        min={field.type === "number" ? 0 : undefined}
                        placeholder={remarks[field.key] ?? ""}
                        onChange={(event) =>
                          setValues((prev) => ({ ...prev, [field.key]: event.target.value }))
                        }
                        className={`mt-1 ${inputClass}`}
                      />
                    )}
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
