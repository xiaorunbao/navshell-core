/**
 * 公开写接口的进程内限流（单实例够用；重启清零）。
 *
 * 登录限流另有专用实现（IP + 账号双维度）。这里是「匿名可写的口子」：
 * 投稿、下单、评论、浏览埋点。防止脚本用同一 IP 刷爆数据库/线索表。
 */
type Bucket = { times: number[] };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds?: number;
  remaining: number;
};

function prune(times: number[], now: number, windowMs: number) {
  return times.filter((time) => now - time < windowMs);
}

/** 命中一次计数；返回是否放行、剩余额度、需要等待的秒数。 */
export function checkPublicRateLimit(
  scope: string,
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const bucketKey = `${scope}|${key || "unknown"}`;
  const now = Date.now();
  let bucket = buckets.get(bucketKey);

  // Map 无上限会被随机 key 打爆：超过阈值就丢弃最早创建的一批（Map 迭代顺序即插入顺序）
  if (!bucket && buckets.size >= MAX_BUCKETS) {
    const first = buckets.keys().next();
    if (!first.done) buckets.delete(first.value);
  }

  if (!bucket) {
    bucket = { times: [] };
    buckets.set(bucketKey, bucket);
  }

  bucket.times = prune(bucket.times, now, windowMs);
  if (bucket.times.length >= limit) {
    const oldest = bucket.times[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
      remaining: 0,
    };
  }

  bucket.times.push(now);
  return { allowed: true, remaining: Math.max(0, limit - bucket.times.length) };
}

/** 测试 / 运维用：清空全部公开写限流桶。 */
export function resetPublicRateLimits() {
  buckets.clear();
}
