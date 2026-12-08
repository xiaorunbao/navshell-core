/**
 * URL 归一化 / slug / 计数解析单测（node:test，零依赖）
 * 运行：node --test tests/
 *
 * 这些函数是「导入脚本」与「运行时 /go 中转」共用的单一实现，
 * 一处规则改动就会同时影响埋点匹配与去重，必须有断言锁住边界。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hostOf,
  normalizeUrl,
  parseCount,
  slugify,
  stripTracking,
  uniqueSlug,
  urlKeyOf,
} from "../src/lib/nav/normalize.mjs";

test("normalizeUrl：小写 host、去 www、去默认端口、去尾斜杠", () => {
  assert.equal(normalizeUrl("HTTPS://WWW.Example.COM:443/Path/"), "https://example.com/Path");
  assert.equal(normalizeUrl("http://example.com:80/a/"), "http://example.com/a");
});

test("normalizeUrl：非默认端口保留（不能当成同一站点）", () => {
  assert.equal(normalizeUrl("https://example.com:8443/x"), "https://example.com:8443/x");
});

test("normalizeUrl：剥掉追踪参数并保留业务参数", () => {
  assert.equal(
    normalizeUrl("https://example.com/p?utm_source=x&id=7&ref=abc&utm_medium=y"),
    "https://example.com/p?id=7"
  );
});

test("normalizeUrl：去 hash，空 path 归为 /", () => {
  assert.equal(normalizeUrl("https://example.com#top"), "https://example.com/");
});

test("normalizeUrl：非法协议与空值返回 null", () => {
  assert.equal(normalizeUrl("ftp://example.com/a"), null);
  assert.equal(normalizeUrl("javascript:alert(1)"), null);
  assert.equal(normalizeUrl(""), null);
  assert.equal(normalizeUrl(undefined), null);
});

test("stripTracking：大小写不敏感地剥追踪参数，业务参数保留", () => {
  const params = stripTracking("?B=2&utm_campaign=x&a=1&UTM_Source=y");
  assert.equal(params.get("a"), "1");
  assert.equal(params.get("B"), "2");
  assert.equal(params.get("utm_campaign"), null);
  assert.equal(params.get("UTM_Source"), null);
});

test("urlKeyOf：同 host+path 的不同 query 视为同一条", () => {
  assert.equal(urlKeyOf("https://www.a.com/path/?from=nav"), "a.com/path");
  assert.equal(urlKeyOf("https://a.com/path?x=1"), "a.com/path");
  assert.equal(urlKeyOf("https://a.com/path/sub/"), "a.com/path/sub");
});

test("urlKeyOf：无法解析时退化为小写原文，不抛错", () => {
  assert.equal(urlKeyOf("not a url"), "not a url");
  assert.equal(urlKeyOf(null), "");
});

test("hostOf：去 www 且与 URL 保持同源", () => {
  assert.equal(hostOf("https://WWW.Baidu.COM/s?wd=1"), "baidu.com");
  assert.equal(hostOf("??? "), "");
});

test("slugify：ASCII 名称优先，中文回退域名（配合 hostOf 使用，host 已去 www）", () => {
  assert.equal(slugify("MidJourney V6!"), "midjourney-v6");
  assert.equal(slugify("图片工具", hostOf("https://www.tool.ai")), "tool-ai");
  assert.equal(slugify("", ""), "site");
});

test("slugify：超长名称截断到 60 字符以内", () => {
  const slug = slugify("a".repeat(100));
  assert.ok(slug.length <= 60, `实际长度 ${slug.length}`);
});

test("uniqueSlug：冲突追加 -2/-3 并写入集合", () => {
  const used = new Set(["ai"]);
  assert.equal(uniqueSlug("ai", used), "ai-2");
  assert.equal(uniqueSlug("ai", used), "ai-3");
  assert.ok(used.has("ai-3"));
});

test("parseCount：K/W 单位与千分位", () => {
  assert.equal(parseCount("2.1K"), 2100);
  assert.equal(parseCount("1.2W"), 12000);
  assert.equal(parseCount("1,234"), 1234);
  assert.equal(parseCount("686"), 686);
});

test("parseCount：脏数据归零而不是 NaN", () => {
  assert.equal(parseCount(""), 0);
  assert.equal(parseCount("abc"), 0);
  assert.equal(parseCount(null), 0);
  assert.equal(parseCount("0"), 0);
});
