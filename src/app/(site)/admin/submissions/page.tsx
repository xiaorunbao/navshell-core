import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { AdminSubmissionsView } from "@/components/admin-submissions-view";

export const metadata: Metadata = {
  title: "投稿审核 · 管理后台",
  robots: { index: false, follow: false },
};

export default async function AdminSubmissionsPage() {
  const user = await getSessionUser();

  if (!user || !(await isAdminUser(user))) forbidden();

  return <AdminSubmissionsView adminName={user.name} />;
}
