/**
 * 告警出口（P2 监控基建）
 *
 * 设计取舍：
 * - 告警通道走环境变量 NAV_ALERT_WEBHOOK（飞书/钉钉/Slack 的 incoming webhook 都吃 JSON POST），
 *   不写死任何第三方 SDK——换通道只改一个 env，不用改代码；
 * - 未配置时只记一条 debug 日志，绝不因为「没配告警」把主流程打挂；
 * - 同一类告警 10 分钟内只发一次（进程内节流），避免库抖一下把群里刷屏；
 * - 请求带 5s 超时：告警通道自己挂了不能拖住健康检查。
 */
import { logger } from "@/lib/logger";

/** 节流窗口：同一 title 在该窗口内只上报一次 */
const THROTTLE_MS = 10 * 60 * 1000;
const SEND_TIMEOUT_MS = 5 * 1000;

const lastSentAt = new Map<string, number>();

export type AlertResult = { sent: boolean; reason?: string };

/**
 * 触发一条告警。
 * @param title 告警标题（也是节流键，同类问题请用稳定标题 + 变化的 detail）
 * @param detail 明细（会被序列化进 text 字段）
 * @param level 严重程度，默认 error
 */
export async function notifyAlert(
  title: string,
  detail: Record<string, unknown> = {},
  level: "warning" | "error" = "error"
): Promise<AlertResult> {
  const webhook = (process.env.NAV_ALERT_WEBHOOK ?? "").trim();
  if (!webhook) {
    logger.debug("alert.skipped", { reason: "未配置 NAV_ALERT_WEBHOOK", title });
    return { sent: false, reason: "未配置告警通道" };
  }

  const now = Date.now();
  const previous = lastSentAt.get(title) ?? 0;
  if (now - previous < THROTTLE_MS) {
    logger.debug("alert.throttled", { title, retryAfterSec: Math.ceil((THROTTLE_MS - (now - previous)) / 1000) });
    return { sent: false, reason: "节流中" };
  }

  const text = `[${level}] ${title}\n${JSON.stringify(detail)}`.slice(0, 1800);
  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // 飞书/钉钉认 msg_type + content.text，Slack 认 text；同时带上兼容字段
      body: JSON.stringify({ msg_type: "text", text, content: { text } }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    lastSentAt.set(title, now);
    logger.info("alert.sent", { title, status: response.status });
    return { sent: true };
  } catch (error) {
    // 告警发不出去只能降级成日志：这里不能再抛，否则健康检查会因为「告警失败」而失败
    logger.error("alert.failed", error, { title });
    return { sent: false, reason: "发送失败" };
  }
}

/** 测试 / 运维用：清空节流记录，让同一条告警可以立即重发。 */
export function resetAlertThrottle() {
  lastSentAt.clear();
}
