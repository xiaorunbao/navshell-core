/**
 * 安全边界单测：开放重定向 + 代理 IP 提取。
 * 这两处一旦错，登录回跳会被拿去钓鱼、限流会被伪造 XFF 绕过。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeRedirectPath } from "../src/lib/redirect.ts";
import { clientIpFromHeaders } from "../src/lib/request-ip.ts";

test("safeRedirectPath：只放行同源相对路径", () => {
  assert.equal(safeRedirectPath("/sites?q=ai"), "/sites?q=ai");
  assert.equal(safeRedirectPath("/user#favorites"), "/user#favorites");
  assert.equal(safeRedirectPath(null), "/");
});

test("safeRedirectPath：拒绝绝对地址、协议相对地址与登录页自身", () => {
  assert.equal(safeRedirectPath("https://evil.example"), "/");
  assert.equal(safeRedirectPath("//evil.example"), "/");
  assert.equal(safeRedirectPath("/login?redirect_to=/admin"), "/");
});

test("safeRedirectPath：拒绝编码与反斜杠绕过", () => {
  assert.equal(safeRedirectPath("/%2f%2fevil.example"), "/");
  assert.equal(safeRedirectPath("/%5cevil.example"), "/");
  assert.equal(safeRedirectPath("/\\evil.example"), "/");
  assert.equal(safeRedirectPath("/%zz"), "/");
});

test("clientIpFromHeaders：优先代理写入的 x-real-ip", () => {
  const headers = new Headers({
    "x-real-ip": "203.0.113.9",
    "x-forwarded-for": "1.2.3.4, 203.0.113.9",
  });
  assert.equal(clientIpFromHeaders(headers), "203.0.113.9");
});

test("clientIpFromHeaders：没有 x-real-ip 时取 XFF 最后一段，不信任第一段", () => {
  const headers = new Headers({ "x-forwarded-for": "6.6.6.6, 198.51.100.7" });
  assert.equal(clientIpFromHeaders(headers), "198.51.100.7");
});

test("clientIpFromHeaders：空头返回 null，超长值被截断", () => {
  assert.equal(clientIpFromHeaders(new Headers()), null);
  const long = "a".repeat(200);
  assert.equal(
    clientIpFromHeaders(new Headers({ "x-real-ip": long })),
    long.slice(0, 64)
  );
});
