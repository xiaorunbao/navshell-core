import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";

/** API 侧管理员守卫：页面可以渲染无权限卡片，接口必须给真实 403。 */
export async function requireAdminApi() {
  const user = await getSessionUser();
  if (!(await isAdminUser(user))) {
    return {
      user: null,
      response: NextResponse.json(
        { ok: false, error: "无权限访问" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return { user, response: null };
}

export function adminJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
