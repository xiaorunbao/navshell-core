"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  getClientIp,
  safeRedirectPath,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { logger } from "@/lib/logger";
import { notifyAlert } from "@/lib/alert";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordLoginFailure,
} from "@/lib/rate-limit";
import { findPasswordUser, touchUserLogin } from "@/lib/users";

export type LoginState = {
  error?: string;
  account?: string;
  remember?: boolean;
};

export async function loginAction(
  _state: LoginState,
  formData: FormData
): Promise<LoginState> {
  const account = String(formData.get("account") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") === "on";
  const redirectTo = safeRedirectPath(String(formData.get("redirect_to") ?? ""));

  if (!account || !password) {
    return { error: "请输入用户名或邮箱和密码", account, remember };
  }

  // 生产环境禁止已知默认口令：即使部署时漏改数据库，也不能让 demo1234 继续可用
  const ip = (await getClientIp()) ?? "unknown";
  if (process.env.NODE_ENV === "production" && password === "demo1234") {
    recordLoginFailure(account, ip);
    return { error: "账号或密码不正确", account, remember };
  }

  // 登录限流：IP + 账号双维度滑动窗口，超限冷却期内直接拒绝（避免账号爆破）
  const limit = checkLoginRateLimit(account, ip);
  if (!limit.allowed) {
    // 被锁这个小动作本身就是要监控的信号：短时间大量锁定说明有人在爆破
    logger.warn("auth.login.locked", { account, ip, retryAfterSec: limit.retryAfterSeconds });
    // 告警按标题节流（10 分钟一条），批量爆破不会把群刷爆
    void notifyAlert("登录限流触发", { account, ip }, "warning");
    return {
      error: `尝试次数过多，请 ${limit.retryAfterSeconds ?? 600} 秒后再试`,
      account,
      remember,
    };
  }

  let dbUser;
  try {
    dbUser = await findPasswordUser(account);
  } catch (error) {
    logger.error("auth.login.query.failed", error, { account });
    return { error: "登录服务暂时不可用，请稍后重试", account, remember };
  }

  if (
    !dbUser?.passwordHash ||
    !verifyPassword(password, dbUser.passwordHash)
  ) {
    recordLoginFailure(account, ip);
    logger.info("auth.login.rejected", { account, ip, reason: dbUser ? "密码错误" : "账号不存在" });
    return {
      error: "账号或密码不正确",
      account,
      remember,
    };
  }

  clearLoginRateLimit(account, ip);
  logger.info("auth.login.success", { account, ip });

  try {
    await touchUserLogin(dbUser.id, ip);
  } catch (error) {
    // 登录时间更新失败不影响本次登录
    console.error("[auth] 更新登录时间失败", error);
  }

  const token = createSessionToken(
    {
      id: dbUser.id,
      account: dbUser.username ?? account,
      name: dbUser.nickname || dbUser.username || account,
      provider: "password",
      avatar: dbUser.avatar,
    },
    remember
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions(remember));

  redirect(redirectTo);
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/");
}
