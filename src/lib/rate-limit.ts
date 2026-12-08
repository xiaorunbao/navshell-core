/**
 * 进程内滑动窗口限流（T3-5 / 清单 §5）：
 * 单实例部署下够用，不需要 Redis；重启即清零（只挡暴力破解，不做持久化封禁）。
 * 两个口子：
 * - checkLoginRateLimit：登录前检查（IP + 账号维度，命中则拒绝尝试）；
 * - recordLoginFailure / clearLoginRateLimit：失败计数 / 登录成功清零。
 */

type Attempt = {
  /** 失败时间戳队列（毫秒），滑动窗口判定 */
  times: number[];
  /** 锁定到期时间（毫秒），命中限流后冷却期内直接拒绝 */
  lockedUntil: number;
};

const WINDOW_MS = 10 * 60 * 1000; // 统计窗口：10 分钟
const MAX_FAILURES = 5; // 窗口内允许失败次数
const LOCK_MS = 10 * 60 * 1000; // 超限冷却：10 分钟

/** 全局 Map：module 级单例，跨请求共享 */
const attempts = new Map<string, Attempt>();

function prune(attempt: Attempt, now: number) {
  attempt.times = attempt.times.filter((time) => now - time < WINDOW_MS);
}

function keyOf(identifier: string, ip: string) {
  return `${ip}|${identifier}`;
}

/** 登录前检查：超限冷却期内直接拒绝（不泄露账号是否存在）。 */
export function checkLoginRateLimit(
  identifier: string,
  ip: string
): { allowed: boolean; retryAfterSeconds?: number } {
  const key = keyOf(identifier, ip);
  const attempt = attempts.get(key);
  const now = Date.now();

  if (!attempt) return { allowed: true };
  prune(attempt, now);

  if (attempt.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((attempt.lockedUntil - now) / 1000),
    };
  }
  return { allowed: true };
}

/** 登录失败：记一笔；窗口内失败达到上限即进入冷却期。 */
export function recordLoginFailure(identifier: string, ip: string) {
  const key = keyOf(identifier, ip);
  const now = Date.now();
  const attempt = attempts.get(key) ?? { times: [], lockedUntil: 0 };

  prune(attempt, now);
  attempt.times.push(now);
  if (attempt.times.length >= MAX_FAILURES) {
    attempt.lockedUntil = now + LOCK_MS;
    // 冷却期内不再累积新失败记录，清空防止 Map 无限膨胀
    attempt.times = [];
  }
  attempts.set(key, attempt);
}

/** 登录成功：清除该 IP + 账号维度的计数（其他维度不动）。 */
export function clearLoginRateLimit(identifier: string, ip: string) {
  attempts.delete(keyOf(identifier, ip));
}

/** 测试 / 运维用：手动解封单个维度。 */
export function resetLoginRateLimit(identifier?: string, ip?: string) {
  if (identifier && ip) attempts.delete(keyOf(identifier, ip));
  else attempts.clear();
}
