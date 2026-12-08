/**
 * 配置解析单测：库里的 key/value 行 → 页面要用的强类型对象。
 * 这些规则决定「后台改配置能否立刻生效、漏填会不会把站点标题清空」，
 * 属于跨 server/client 的单一实现，改动前必须有断言兜住。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SETTINGS_DEFAULTS,
  SETTING_KEYS,
  brandColorVars,
  resolveSettings,
  withBrandName,
} from "../src/lib/settings-shared.ts";

test("resolveSettings：空行集返回默认值", () => {
  const settings = resolveSettings([]);
  assert.equal(settings.brandName, SETTINGS_DEFAULTS.brandName);
  assert.equal(settings.paymentEnabled, false);
  assert.equal(settings.paymentAmount, 199);
  assert.equal(settings.setupDone, false);
  assert.equal(settings.icp, "");
});

test("resolveSettings：库里的行按 SETTING_KEYS 映射进字段", () => {
  const settings = resolveSettings([
    { keyName: "brand.name", value: "导航站" },
    { keyName: "theme.primary", value: "#00aa88" },
    { keyName: "site.url", value: "https://nav.example.com" },
  ]);
  assert.equal(settings.brandName, "导航站");
  assert.equal(settings.themePrimary, "#00aa88");
  assert.equal(settings.siteUrl, "https://nav.example.com");
});

test("resolveSettings：空值不覆盖默认（漏填不会清空标题）", () => {
  const settings = resolveSettings([
    { keyName: "brand.name", value: "" },
    { keyName: "brand.title", value: "   " },
  ]);
  assert.equal(settings.brandName, SETTINGS_DEFAULTS.brandName);
  assert.equal(settings.brandTitle, SETTINGS_DEFAULTS.brandTitle);
});

test("resolveSettings：icp / siteUrl / licenseDomain 允许显式清空", () => {
  const settings = resolveSettings([
    { keyName: "site.icp", value: "" },
    { keyName: "site.url", value: "" },
    { keyName: "license.domain", value: "" },
  ]);
  assert.equal(settings.icp, "");
  assert.equal(settings.siteUrl, "");
  assert.equal(settings.licenseDomain, "");
});

test("resolveSettings：未登记的键被忽略，脏数据不影响渲染", () => {
  const settings = resolveSettings([{ keyName: "hacker.key", value: "<script>" }]);
  assert.equal(settings.brandName, SETTINGS_DEFAULTS.brandName);
  assert.ok(!Object.values(settings).includes("<script>"));
});

test("resolveSettings：支付开关接受 true/1，其余一律关闭", () => {
  assert.equal(resolveSettings([{ keyName: "payment.enabled", value: "true" }]).paymentEnabled, true);
  assert.equal(resolveSettings([{ keyName: "payment.enabled", value: "1" }]).paymentEnabled, true);
  assert.equal(resolveSettings([{ keyName: "payment.enabled", value: "yes" }]).paymentEnabled, false);
});

test("resolveSettings：金额非法时回落 199，避免 0 元下单", () => {
  assert.equal(resolveSettings([{ keyName: "payment.amount", value: "abc" }]).paymentAmount, 199);
  assert.equal(resolveSettings([{ keyName: "payment.amount", value: "0" }]).paymentAmount, 199);
  assert.equal(resolveSettings([{ keyName: "payment.amount", value: "9.9" }]).paymentAmount, 9.9);
});

test("resolveSettings：setup.done 接受 1/true（向导完成后不允许重跑）", () => {
  assert.equal(resolveSettings([{ keyName: "setup.done", value: "1" }]).setupDone, true);
  assert.equal(resolveSettings([{ keyName: "setup.done", value: "true" }]).setupDone, true);
  assert.equal(resolveSettings([{ keyName: "setup.done", value: "0" }]).setupDone, false);
});

test("SETTING_KEYS：每个键都映射到 NavSettings 的真实字段（无拼错导致的静默失效）", () => {
  const fields = new Set(Object.keys(SETTINGS_DEFAULTS));
  for (const [key, field] of Object.entries(SETTING_KEYS)) {
    assert.ok(fields.has(field), `键 ${key} 映射到了不存在的字段 ${field}`);
  }
});

test("withBrandName：页面名前缀统一拼品牌后缀", () => {
  const settings = resolveSettings([{ keyName: "brand.name", value: "rainbow" }]);
  assert.equal(withBrandName("登录", settings), "登录 · rainbow");
});

test("brandColorVars：合法主色生成一整套 CSS 变量", () => {
  const vars = brandColorVars("#f1404b");
  assert.equal(vars["--brand"], "#f1404b");
  assert.equal(vars["--brand-deep"], "#d43842");
  assert.equal(vars["--brand-soft"], "rgba(241, 64, 75, 0.1)");
  assert.equal(vars["--primary"], "#f1404b");
});

test("brandColorVars：非法色值回落默认主色，不把坏色值写进 CSS", () => {
  for (const bad of ["red", "#fff", "#gggggg", ""]) {
    assert.equal(brandColorVars(bad)["--brand"], SETTINGS_DEFAULTS.themePrimary);
  }
});
