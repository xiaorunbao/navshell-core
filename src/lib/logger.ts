/**
 * 服务端结构化日志（P2 监控基建）
 *
 * 现状：全仓只有 console.error，容器日志里是一段段不可解析的字符串，
 * 出问题只能靠 grep 人肉拼上下文。这里统一成「一行一个 JSON」：
 * - 字段固定 ts / level / event / service，其余为业务字段，可直接被
 *   `docker logs | jq`、Loki、CloudWatch 之类消费；
 * - 敏感字段（密码 / token / cookie / authorization）与超长字符串先脱敏再落盘，
 *   避免把凭据写进日志；
 * - 只允许服务端模块引用：客户端 import 会在 bundle 里带出一堆无用代码
 *   （仓里没有装 server-only 包，这里靠约定 + 代码评审守住）。
 */

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

/** 键名命中即整段替换，不做半脱敏（部分遮掩反而让人以为拿到了真值）。 */
const SENSITIVE_KEY = /pass(word)?|token|secret|cookie|authorization|credential|signature/i;
const MAX_STRING = 400;
const MAX_STACK_LINES = 6;
const SERVICE = "nav-web";

/** 把 Error 压成可序列化对象：只留前几行栈，避免一条日志几百 KB。 */
function serializeError(error: unknown): LogFields {
  if (!(error instanceof Error)) return { error: String(error).slice(0, MAX_STRING) };
  const stack = (error.stack ?? "").split("\n").slice(0, MAX_STACK_LINES).join("\n");
  return { error: error.name, message: error.message.slice(0, MAX_STRING), stack };
}

/** 递归清洗字段：敏感键打码、长字符串截断、嵌套对象最多两层（防止日志里套整份请求体）。 */
function sanitize(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…(${value.length})` : value;
  }
  if (value === null || typeof value !== "object") return value;
  if (depth >= 2) return "[嵌套过深已省略]";
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitize(item, depth + 1));
  if (value instanceof Error) return serializeError(value);
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEY.test(key) ? "[已脱敏]" : sanitize(item, depth + 1);
  }
  return result;
}

/**
 * 写一条结构化日志。
 * @param level 级别（warn/error 走 stderr，其余走 stdout）
 * @param event 事件名，建议 `模块.动作`（如 `auth.login.failed`），便于按前缀聚合
 * @param fields 业务字段
 */
export function logEvent(level: LogLevel, event: string, fields: LogFields = {}) {
  const line = {
    ts: new Date().toISOString(),
    level,
    event,
    service: SERVICE,
    ...(sanitize(fields) as LogFields),
  };
  const text = `${JSON.stringify(line)}\n`;
  // 直接写流而不是 console.*：console 会插入时间戳/换行前缀，破坏单行 JSON 解析
  if (level === "warn" || level === "error") process.stderr.write(text);
  else process.stdout.write(text);
}

export const logger = {
  debug: (event: string, fields?: LogFields) => logEvent("debug", event, fields),
  info: (event: string, fields?: LogFields) => logEvent("info", event, fields),
  warn: (event: string, fields?: LogFields) => logEvent("warn", event, fields),
  /** 异常统一出口：error 字段自动序列化，调用方只需给事件名与上下文。 */
  error: (event: string, error: unknown, fields?: LogFields) =>
    logEvent("error", event, { ...fields, ...serializeError(error) }),
};
