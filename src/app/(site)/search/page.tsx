import type { Metadata } from "next";
import { SearchResults } from "./search-results";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ s?: string }>;
}): Promise<Metadata> {
  const [{ s }, settings] = await Promise.all([searchParams, getSettings()]);
  const query = (s ?? "").trim();
  return {
    title: query
      ? `“${query}”的搜索结果 · ${settings.brandName}`
      : withBrandName("搜索", settings),
    // 搜索结果页不进索引：参数组合无限，收进去只会稀释站点质量
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string }>;
}) {
  const { s } = await searchParams;
  return <SearchResults initialQuery={s ?? ""} />;
}
