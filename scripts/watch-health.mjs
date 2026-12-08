/**
 * 外部健康巡检（配合容器编排 / cron 使用）
 *
 * 为什么要有它：进程自己健康时才能上报自己的异常，web 挂掉时进程内的
 * alert.ts 是哑的。这个脚本从外部打 /api/health，连续失败到阈值后
 * 才向 NAV_ALERT_WEBHOOK 推一条消息，状态恢复后再补一条恢复通知。
 *
 * 用法：
 *   node scripts/watch-health.mjs                       # 单次巡检，异常退 1
 *   node scripts/watch-health.mjs --interval 60         # 每 60 秒轮询
 *   node scripts/watch-health.mjs --url http://localhost:8080/api/health
 */
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const URL_HEALTH = option("url", process.env.NAV_HEALTH_URL ?? "http://127.0.0.1:3000/api/health");
const INTERVAL_SEC = Number(option("interval", "0")) || 0;
const FAIL_THRESHOLD = Number(option("fail-threshold", "2")) || 2;
const TIMEOUT_MS = 5000;

let consecutiveFailures = 0;
/** 是否已经报过「故障」，用于避免重复推送与发出恢复通知 */
let alerting = false;

/** 单次探活：返回 { ok, status, latencyMs, detail }，异常一律折成 ok=false。 */
async function probe() {
  const started = Date.now();
  try {
    const response = await fetch(URL_HEALTH, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = await response.json().catch(() => null);
    const ok = response.status === 200 && body?.ok === true;
    return { ok, status: response.status, latencyMs: Date.now() - started, detail: body };
  } catch (error) {
    return { ok: false, status: 0, latencyMs: Date.now() - started, detail: String(error?.message ?? error).slice(0, 120) };
  }
}

/** 只发一条文本消息，未配置通道就只打日志（巡检本身不因告警失败而失败）。 */
async function notify(title, detail) {
  const webhook = (process.env.NAV_ALERT_WEBHOOK ?? "").trim();
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: "warn", event: "watch.alert", title, detail }));
  if (!webhook) return;
  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ msg_type: "text", text: `${title}\n${JSON.stringify(detail)}` }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: "error", event: "watch.alert.failed", message: String(error) }));
  }
}

async function tick() {
  const result = await probe();
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: result.ok ? "info" : "warn",
      event: "watch.probe",
      url: URL_HEALTH,
      ok: result.ok,
      status: result.status,
      latencyMs: result.latencyMs,
      consecutiveFailures: result.ok ? 0 : consecutiveFailures + 1,
      sites: result.detail?.sites,
      schemaVersion: result.detail?.schemaVersion,
    })
  );

  if (result.ok) {
    consecutiveFailures = 0;
    if (alerting) {
      alerting = false;
      await notify("服务已恢复", { url: URL_HEALTH, latencyMs: result.latencyMs });
    }
    return true;
  }

  consecutiveFailures += 1;
  if (consecutiveFailures >= FAIL_THRESHOLD && !alerting) {
    alerting = true;
    await notify("健康检查连续失败", {
      url: URL_HEALTH,
      consecutiveFailures,
      lastStatus: result.status,
      detail: result.detail,
    });
  }
  return false;
}

async function main() {
  if (INTERVAL_SEC <= 0) {
    const ok = await tick();
    process.exit(ok ? 0 : 1);
  }
  // 轮询模式：单个 tick 的异常不能打断循环，否则一次网络抖动就让巡检停摆
  for (;;) {
    await tick().catch((error) => {
      console.error(JSON.stringify({ ts: new Date().toISOString(), level: "error", event: "watch.tick.failed", message: String(error) }));
    });
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_SEC * 1000));
  }
}

main();
