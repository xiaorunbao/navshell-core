import { exportSitesCsv } from "@/lib/admin-nav";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { NextResponse } from "next/server";

/** 导出全量站点 CSV（列头与导入器一致），直接作为附件下载。 */
export async function GET() {
  const user = await getSessionUser();
  if (!(await isAdminUser(user))) {
    return NextResponse.json({ ok: false, error: "无权限访问" }, { status: 403 });
  }

  try {
    const csv = `\uFEFF${await exportSitesCsv()}`;
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        // 中文 Excel 需要 BOM，否则会按本地编码解成乱码
        "Content-Disposition": `attachment; filename="nav-sites-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[admin/sites/export] 导出失败：", error);
    return NextResponse.json({ ok: false, error: "导出失败" }, { status: 500 });
  }
}
