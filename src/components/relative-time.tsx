"use client";

import { useEffect, useState } from "react";
import { formatRelative } from "@/lib/site";

/**
 * 相对时间文案：首帧输出绝对日期，与服务端/预渲染结果一致；
 * 挂载后再换成「N 个月前更新」，避免 Date.now() 引发的 hydration 文本不匹配。
 */
export function RelativeTime({
  date,
  fallback,
  plain = false,
}: {
  date: string;
  /** 挂载前展示的兜底文案，默认用绝对日期。 */
  fallback?: string;
  /** 去掉「更新」后缀，用于资讯发布时间（原型显示「2年前」）。 */
  plain?: boolean;
}) {
  const [text, setText] = useState(fallback ?? date);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = formatRelative(date).replace(/\s+/g, "");
      setText(plain ? next.replace(/更新$/, "") : next);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [date, plain]);

  return <>{text}</>;
}
