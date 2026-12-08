"use client";

import { useActionState } from "react";
import { completeSetup, type SetupFormState } from "@/app/setup/actions";

/** 向导字段：与后台「站点设置」同一套键，这里只挑首次部署必须定的。 */
type SetupDefaults = {
  brandName: string;
  brandTitle: string;
  brandDescription: string;
  themePrimary: string;
  paymentAmount: string;
};

const inputClass =
  "h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-primary";

/** 首次部署初始化向导：填品牌 / 付费 / 授权域名，提交后 setup.done=1，全站门禁放行。 */
export function SetupWizard({
  setupToken,
  defaults,
}: {
  setupToken: string;
  defaults: SetupDefaults;
}) {
  const [state, formAction, pending] = useActionState<SetupFormState, FormData>(completeSetup, {});

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
      {/* 公网初始化口令：页面 URL 带 token 时透传到 Server Action，动作侧会再校验一次 */}
      {setupToken && <input type="hidden" name="setupToken" value={setupToken} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs text-muted-foreground">品牌名（必填）</span>
          <input
            name="brandName"
            defaultValue={defaults.brandName}
            required
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">站点根地址（用于 sitemap / 分享链接）</span>
          <input name="siteUrl" placeholder="https://nav.example.com" className={`mt-1 ${inputClass}`} />
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">首页标题</span>
          <input name="brandTitle" defaultValue={defaults.brandTitle} className={`mt-1 ${inputClass}`} />
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">主题主色（#RRGGBB）</span>
          <input
            name="themePrimary"
            defaultValue={defaults.themePrimary}
            placeholder="#f1404b"
            className={`mt-1 ${inputClass}`}
          />
        </label>
      </div>

      <label className="block">
        <span className="text-xs text-muted-foreground">品牌简介</span>
        <textarea
          name="brandDescription"
          rows={3}
          defaultValue={defaults.brandDescription}
          className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 rounded-md border border-border px-3 py-2">
          <input type="checkbox" name="paymentEnabled" className="size-4" />
          <span className="text-xs text-foreground">开启付费收录（投稿先生成待支付订单）</span>
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">付费价格（元）</span>
          <input
            name="paymentAmount"
            type="number"
            min={0}
            defaultValue={defaults.paymentAmount}
            className={`mt-1 ${inputClass}`}
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs text-muted-foreground">备案号（留空不渲染）</span>
          <input name="icp" className={`mt-1 ${inputClass}`} />
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">
            授权域名（License 白名单，留空不启用拦截）
          </span>
          <input name="licenseDomain" placeholder="nav.example.com" className={`mt-1 ${inputClass}`} />
        </label>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full gradient-brand py-2 text-xs text-white disabled:opacity-50"
      >
        {pending ? "保存中…" : "完成初始化，进入站点"}
      </button>
    </form>
  );
}
