import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { AdminAdsView } from "@/components/admin-ads-view";

export const metadata: Metadata = {
  title: "广告管理 · 管理后台",
  robots: { index: false, follow: false },
};

export default async function AdminAdsPage() {
  const user = await getSessionUser();

  if (!user || !(await isAdminUser(user))) forbidden();

  return <AdminAdsView adminName={user.name} />;
}
