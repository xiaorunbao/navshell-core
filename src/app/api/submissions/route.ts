import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { checkPublicRateLimit } from "@/lib/public-rate-limit";
import { clientIpFromHeaders } from "@/lib/request-ip";
import {
  createSubmission,
  listExpiringSoon,
  listSubmissions,
  listSubmissionsByUser,
} from "@/lib/submissions";
import { getPaymentConfig } from "@/lib/payment";
import { logger } from "@/lib/logger";

/**
 * 投稿列表：
 * - `?mine=1` 返回当前登录用户（按 userId 关联，013 起不再按 contact 串匹配）的投稿记录
 * - 否则为后台审核列表，仅管理员可访问
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  const mine = new URL(request.url).searchParams.get("mine") === "1";

  if (mine) {
    if (!user) {
      return NextResponse.json(
        { error: "请先登录" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
    try {
      const submissions = await listSubmissionsByUser(user.id);
      return NextResponse.json(
        { ok: true, submissions },
        { headers: { "Cache-Control": "no-store" } }
      );
    } catch (error) {
      logger.error("submissions.mine.failed", error);
      return NextResponse.json(
        { ok: false, submissions: [] },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  if (!(await isAdminUser(user))) {
    return NextResponse.json({ error: "无权限访问" }, { status: 403 });
  }

  try {
    const [submissions, expiring, payment] = await Promise.all([
      listSubmissions(),
      listExpiringSoon(),
      getPaymentConfig(),
    ]);
    return NextResponse.json(
      { ok: true, submissions, expiring, payment },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    logger.error("submissions.list.failed", error);
    return NextResponse.json(
      { ok: false, submissions: [] },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

/** 投稿收录申请：按付费开关初始化待支付订单或直接进入待审核。 */
export async function POST(request: Request) {
  // 登录态只读一次：有身份就落 userId，游客投稿仍允许
  const user = await getSessionUser();

  // 匿名投稿可写：同一 IP 每小时最多 5 条，避免脚本刷爆投稿表
  const ip = clientIpFromHeaders(request.headers) ?? "unknown";
  const rate = checkPublicRateLimit("submissions", ip, 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `提交过于频繁，请 ${rate.retryAfterSeconds} 秒后再试` },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds ?? 60),
        },
      }
    );
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const url = typeof payload.url === "string" ? payload.url.trim() : "";
  const category =
    typeof payload.category === "string" && payload.category.trim()
      ? payload.category.trim().slice(0, 64)
      : null;
  const description =
    typeof payload.desc === "string" && payload.desc.trim()
      ? payload.desc.trim().slice(0, 2000)
      : typeof payload.description === "string" && payload.description.trim()
        ? payload.description.trim().slice(0, 2000)
        : null;
  const contact =
    typeof payload.contact === "string" && payload.contact.trim()
      ? payload.contact.trim().slice(0, 255)
      : null;

  if (!name) {
    return NextResponse.json({ error: "请填写站点名称" }, { status: 400 });
  }
  if (!url || !/^https?:\/\/.+/i.test(url)) {
    return NextResponse.json(
      { error: "站点地址需以 http:// 或 https:// 开头" },
      { status: 400 }
    );
  }

  const payment = await getPaymentConfig();
  // 登录用户把身份落到投稿上（「我的投稿」按 userId 查）；游客为 null
  const userId = user?.id ?? null;

  try {
    const submission = await createSubmission(
      { name, url, category, description, contact, userId },
      { paymentEnabled: payment.enabled, amount: payment.amount }
    );
    return NextResponse.json(
      { ok: true, submission, payment },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    logger.error("submissions.create.failed", error);
    return NextResponse.json(
      { error: "提交失败，请稍后重试" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
