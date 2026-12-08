import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { expireListing, extendListing, getSubmission } from "@/lib/submissions";

/**
 * 收录到期管理（T1-5）：一键延期 / 一键下架。
 * body: { action: "extend" | "expire", days?: number, note?: string }
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user || !(await isAdminUser(user))) {
    return NextResponse.json({ error: "仅管理员可管理收录期限" }, { status: 403 });
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }
  const action = payload.action === "extend" ? "extend" : payload.action === "expire" ? "expire" : null;
  if (!action) {
    return NextResponse.json({ error: "操作无效" }, { status: 400 });
  }

  const submission = await getSubmission(id);
  if (!submission) {
    return NextResponse.json({ error: "投稿不存在" }, { status: 404 });
  }
  if (submission.status !== "live" && submission.status !== "expired") {
    return NextResponse.json(
      { error: `当前状态（${submission.status}）不在收录期内，无法延期或下架` },
      { status: 400 }
    );
  }

  try {
    const record =
      action === "extend"
        ? await extendListing(id, {
            operator: user.name,
            days: Number(payload.days) > 0 ? Number(payload.days) : undefined,
          })
        : await expireListing(id, {
            operator: user.name,
            note: typeof payload.note === "string" ? payload.note : null,
          });
    return NextResponse.json(
      { ok: true, submission: record },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[submissions] 期限操作失败：", error);
    return NextResponse.json(
      { error: "操作失败，请稍后重试" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
