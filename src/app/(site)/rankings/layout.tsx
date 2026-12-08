import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getSettings } from "@/lib/settings";

/** 排行榜页是客户端组件，不能自己导出 metadata；用 layout 补标题与 canonical */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: `网址推荐榜｜${settings.brandName}`,
    description: "按点击与收藏排序的网址与软件排行榜：日榜、周榜、月榜、总榜，每日更新，覆盖 AI 工具、素材与开发资源。",
    alternates: { canonical: "/rankings" },
  };
}

export default function RankingsLayout({ children }: { children: ReactNode }) {
  return children;
}
