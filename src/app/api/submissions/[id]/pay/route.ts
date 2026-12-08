import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { getSubmission, markSubmissionPaid } from "@/lib/submissions";

/**
 * 后台「标记已付」：人工收款闭环的关键一步。
 *
 * 这是**管理员专属**接口，不是前端支付回调——投稿人无法自己把订单改成已支付，
 * 必须由管理员核对到账后在后台点确认，状态才从 pending_payment 推进到 pending_review。
 * 接入真实支付网关后，改为由网关异步回调调用 lib 层的 markSubmissionPaid。
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user || !(await isAdminUser(user))) {
    return NextResponse.json({ error: "仅管理员可确认收款" }, { status: 403 });
  }

  let note: string | null = null;
  try {
    const payload = (await request.json()) as { note?: unknown };
    if (typeof payload.note === "string" && payload.note.trim()) {
      note = payload.note.trim().slice(0, 200);
    }
  } catch {
    note = null;
  }

  const submission = await getSubmission(id);
  if (!submission) {
    return NextResponse.json({ error: "投稿不存在" }, { status: 404 });
  }
  if (submission.status !== "pending_payment") {
    return NextResponse.json(
      { error: `当前状态（${submission.status}）不是待支付，无需确认收款` },
      { status: 400 }
    );
  }

  try {
    const paid = await markSubmissionPaid(id, { operator: user.name, note });
    return NextResponse.json(
      { ok: true, submission: paid },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[submissions] 标记已付失败：", error);
    return NextResponse.json(
      { error: "确认收款失败，请稍后重试" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
