/**
 * 登录限流单测：5 次失败锁 10 分钟，冷却期内正确密码也不放行。
 * 限流是防爆破的唯一一道进程内闸门，规则写错要么形同虚设、要么把正常用户锁死。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordLoginFailure,
  resetLoginRateLimit,
} from "../src/lib/rate-limit.ts";

const IP = "203.0.113.7";

test("未失败过的账号默认放行", () => {
  resetLoginRateLimit();
  assert.equal(checkLoginRateLimit("demo", IP).allowed, true);
});

test("前 4 次失败仍允许重试，第 5 次失败后进入冷却期", () => {
  resetLoginRateLimit();
  for (let i = 0; i < 4; i += 1) {
    recordLoginFailure("demo", IP);
    assert.equal(checkLoginRateLimit("demo", IP).allowed, true, `第 ${i + 1} 次失败后不该锁`);
  }
  recordLoginFailure("demo", IP);
  const locked = checkLoginRateLimit("demo", IP);
  assert.equal(locked.allowed, false);
  // 冷却 10 分钟，秒数应在 (590, 600] 区间内（执行耗时导致轻微递减）
  assert.ok(locked.retryAfterSeconds > 590 && locked.retryAfterSeconds <= 600, `实际 ${locked.retryAfterSeconds}`);
  resetLoginRateLimit();
});

test("维度隔离：换个账号或换 IP 不受影响", () => {
  resetLoginRateLimit();
  for (let i = 0; i < 5; i += 1) recordLoginFailure("victim", IP);
  assert.equal(checkLoginRateLimit("victim", IP).allowed, false);
  assert.equal(checkLoginRateLimit("other", IP).allowed, true, "同 IP 其他账号不该被连带锁");
  assert.equal(checkLoginRateLimit("victim", "198.51.100.9").allowed, true, "同账号其他 IP 不该被连带锁");
  resetLoginRateLimit();
});

test("登录成功清零后立即恢复放行", () => {
  resetLoginRateLimit();
  for (let i = 0; i < 5; i += 1) recordLoginFailure("demo", IP);
  assert.equal(checkLoginRateLimit("demo", IP).allowed, false);
  clearLoginRateLimit("demo", IP);
  assert.equal(checkLoginRateLimit("demo", IP).allowed, true);
});

test("resetLoginRateLimit：无参清空全部维度", () => {
  for (let i = 0; i < 5; i += 1) {
    recordLoginFailure("a", IP);
    recordLoginFailure("b", IP);
  }
  resetLoginRateLimit();
  assert.equal(checkLoginRateLimit("a", IP).allowed, true);
  assert.equal(checkLoginRateLimit("b", IP).allowed, true);
});
