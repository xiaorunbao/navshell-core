import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";

export async function GET() {
  const user = await getSessionUser();

  return NextResponse.json(
    // 只下发布尔值，后台权限仍由 API / 页面各自校验，前端不持有白名单
    { user, isAdmin: await isAdminUser(user) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
