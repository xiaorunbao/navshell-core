import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { AdminCommentsView } from "@/components/admin-comments-view";

export const metadata: Metadata = {
  title: "评论审核 · 管理后台",
  robots: { index: false, follow: false },
};

export default async function AdminCommentsPage() {
  const user = await getSessionUser();

  if (!user || !(await isAdminUser(user))) forbidden();

  return <AdminCommentsView adminName={user.name} />;
}
