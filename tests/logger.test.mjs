/**
 * 结构化日志单测：一行一个 JSON、敏感字段脱敏、超长字符串截断。
 * 日志格式一旦飘，日志平台的解析规则就会全军覆没，所以格式本身也要锁住。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { logEvent, logger } from "../src/lib/logger.ts";

/** 临时劫持 stdout/stderr，收集 logger 写出的一行再还原。 */
function captureLine(write) {
  const chunks = [];
  const origin = { out: process.stdout.write, err: process.stderr.write };
  const collect = (chunk) => {
    chunks.push(String(chunk));
    return true;
  };
  process.stdout.write = collect;
  process.stderr.write = collect;
  try {
    write();
  } finally {
    process.stdout.write = origin.out;
    process.stderr.write = origin.err;
  }
  return chunks.join("").trim();
}

test("输出单行 JSON，含 ts/level/event/service 与业务字段", () => {
  const line = captureLine(() => logEvent("info", "test.event", { siteId: "site_1" }));
  assert.equal(line.split("\n").length, 1, "必须是一行，多行会破坏按行解析");
  const parsed = JSON.parse(line);
  assert.equal(parsed.level, "info");
  assert.equal(parsed.event, "test.event");
  assert.equal(parsed.service, "nav-web");
  assert.equal(parsed.siteId, "site_1");
  assert.ok(!Number.isNaN(Date.parse(parsed.ts)));
});

test("敏感字段整段打码（密码/token/cookie 不进日志）", () => {
  const line = captureLine(() =>
    logEvent("info", "test.secret", {
      password: "demo1234",
      accessToken: "tk_abc",
      cookie: "nav_session=xxx",
      authorization: "Bearer xyz",
      account: "demo",
    })
  );
  const parsed = JSON.parse(line);
  assert.equal(parsed.password, "[已脱敏]");
  assert.equal(parsed.accessToken, "[已脱敏]");
  assert.equal(parsed.cookie, "[已脱敏]");
  assert.equal(parsed.authorization, "[已脱敏]");
  assert.equal(parsed.account, "demo", "普通字段保持原值");
});

test("超长字符串截断并标注原长度，避免单条日志过大", () => {
  const line = captureLine(() => logEvent("info", "test.long", { body: "x".repeat(1000) }));
  const parsed = JSON.parse(line);
  assert.ok(parsed.body.length < 500);
  assert.match(parsed.body, /…\(1000\)$/);
});

test("logger.error 把 Error 压成 name/message/stack", () => {
  const line = captureLine(() => logger.error("test.failed", new Error("库连不上"), { step: "query" }));
  const parsed = JSON.parse(line);
  assert.equal(parsed.level, "error");
  assert.equal(parsed.error, "Error");
  assert.equal(parsed.message, "库连不上");
  assert.ok(parsed.stack.includes("Error: 库连不上"));
  assert.equal(parsed.step, "query");
});
