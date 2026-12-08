import type { Metadata } from "next";
import { BookmarkView } from "@/components/bookmark-view";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("我的书签", settings),
    description: "收藏的站点与最近访问记录，本地保存的个人快捷书签页。",
  };
}

export default function BookmarkPage() {
  return <BookmarkView />;
}
