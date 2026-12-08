import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { AdminNavView } from "@/components/admin-nav-view";

export const metadata: Metadata = {
  title: "内容管理 · 管理后台",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const user = await getSessionUser();

  // 非管理员走 forbidden 边界，由 admin/forbidden.tsx 渲染 403 页面
  if (!user || !(await isAdminUser(user))) forbidden();

  return <AdminNavView adminName={user.name} />;
}
