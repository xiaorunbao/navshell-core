/**
 * 导入器字段闸门单测（T1-1）：不合格条目要进 rejects 台账，而不是静默入库。
 * 规则已抽到 src/lib/nav/site-draft.mjs，与 scripts/import-nav-data.mjs 共用同一实现。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanName, validateSiteDraft } from "../src/lib/nav/site-draft.mjs";

const valid = { slug: "midjourney", name: "MidJourney", url: "https://www.midjourney.com/home/", urlKey: "midjourney.com/home" };

test("合法草稿返回空原因列表", () => {
  assert.deepEqual(validateSiteDraft(valid), []);
});

test("strictSlug 模式：中文/大写 slug 判非法（换源数据必须是 ASCII 路由片段）", () => {
  assert.deepEqual(validateSiteDraft(valid, { strictSlug: true }), []);
  const reasons = validateSiteDraft({ ...valid, slug: "图片工具" }, { strictSlug: true });
  assert.equal(reasons.length, 1);
  assert.match(reasons[0], /slug 非法/);
});

test("非 strictSlug 模式：允许旧 id，但 .html / 空格 / 斜杠仍要拦", () => {
  assert.deepEqual(validateSiteDraft({ ...valid, slug: "site_562f493f0f0ddedc" }), []);
  for (const slug of ["a.html", "a b", "a/b"]) {
    assert.match(validateSiteDraft({ ...valid, slug })[0], /slug 含/);
  }
});

test("必填字段缺失逐条记账", () => {
  const reasons = validateSiteDraft({});
  assert.equal(reasons.length, 4);
  assert.ok(reasons.includes("slug 为空"));
  assert.ok(reasons.includes("name 为空"));
  assert.ok(reasons.includes("url 协议非法"));
  assert.ok(reasons.includes("urlKey 为空"));
});

test("url 只认 http(s)，长度上限 1024", () => {
  assert.match(validateSiteDraft({ ...valid, url: "javascript:alert(1)" })[0], /url 协议非法/);
  assert.match(validateSiteDraft({ ...valid, url: "ftp://a.com/x" })[0], /url 协议非法/);
  const tooLong = `https://a.com/${"x".repeat(1100)}`;
  assert.match(validateSiteDraft({ ...valid, url: tooLong })[0], /url 超长/);
});

test("urlKey 只允许 host+path 形状，带空格/非法字符要拦", () => {
  assert.deepEqual(validateSiteDraft({ ...valid, urlKey: "a.com" }), []);
  assert.deepEqual(validateSiteDraft({ ...valid, urlKey: "a.com/b/c" }), []);
  assert.match(validateSiteDraft({ ...valid, urlKey: "a .com" })[0], /urlKey 非法/);
  assert.match(validateSiteDraft({ ...valid, urlKey: "-a.com" })[0], /urlKey 非法/);
});

test("cleanName：截掉「名称 ｜ 域名」尾巴、压空格、超长截断", () => {
  assert.equal(cleanName("MidJourney ｜ midjourney.com"), "MidJourney");
  assert.equal(cleanName("  A   B  "), "A B");
  assert.equal(cleanName("x".repeat(200)).length, 128);
  assert.equal(cleanName(null), "");
});
