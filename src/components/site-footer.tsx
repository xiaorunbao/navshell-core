"use client";

import Link from "next/link";
import { useSettings } from "@/components/settings-provider";
import { COMMERCE_ENABLED } from "@/lib/commerce";

/**
 * 全站页脚（清单 §5 合规入口）：品牌文案 + 隐私/协议/举报链接 + 备案号。
 * 之前合规三页只有头图导航能进，用户习惯在页脚找这些链接。
 */
export function SiteFooter() {
  const settings = useSettings();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-5 text-xs text-muted-foreground sm:px-5 lg:px-6">
        <span>
          © {year} {settings.brandName}
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/start" className="text-brand hover:underline">
            免费起站
          </Link>
          <Link href="/about" className="hover:text-foreground">
            关于我们
          </Link>
          {/* 试玩页与开源说明不涉收费，商业化关闭时也保留：它们是「先看懂再决定」的入口 */}
          <Link href="/demo" className="hover:text-foreground">
            样品试玩
          </Link>
          <Link href="/open" className="hover:text-foreground">
            开源说明
          </Link>
          <Link href="/privacy" className="hover:text-foreground">
            隐私政策
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            用户协议
          </Link>
          <Link href="/report" className="hover:text-foreground">
            内容举报
          </Link>
          {/* 定价 / 退款属于收费口径，商业化关闭时不展示，避免页脚出现"在售"入口 */}
          {COMMERCE_ENABLED && (
            <>
              <Link href="/pricing" className="hover:text-foreground">
                定价与数据包
              </Link>
              <Link href="/refund" className="hover:text-foreground">
                退款口径
              </Link>
            </>
          )}
        </span>
        {settings.icp && (
          <a
            href={settings.icpLink || "https://beian.miit.gov.cn/"}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground"
          >
            {settings.icp}
          </a>
        )}
        {/* 许可署名：默认展示，持有商业数据包授权可在后台清空 brand.credit */}
        {settings.brandCredit && (
          <span className="text-muted-foreground/80">{settings.brandCredit}</span>
        )}
      </div>
    </footer>
  );
}
