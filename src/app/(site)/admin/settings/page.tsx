import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { AdminSettingsView } from "@/components/admin-settings-view";

export const metadata: Metadata = {
  title: "站点设置 · 管理后台",
  robots: { index: false, follow: false },
};

export default async function AdminSettingsPage() {
  const user = await getSessionUser();

  if (!user || !(await isAdminUser(user))) forbidden();

  return <AdminSettingsView adminName={user.name} />;
}
