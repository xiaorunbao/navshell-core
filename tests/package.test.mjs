import test from "node:test";
import assert from "node:assert/strict";
import { classifyDescBy, isSaleEligible, normalizeDesc, selectSample } from "../src/lib/nav/package.mjs";

test("normalizeDesc 压缩空白与句末标点", () => {
  assert.equal(normalizeDesc("  AI  工具。 "), "AI 工具");
  assert.equal(normalizeDesc("全角\u3000空格！"), "全角 空格");
});

test("classifyDescBy：与源站一致 public，改写 rewrite，缺源 public", () => {
  assert.equal(classifyDescBy("AI 写作助手", "AI 写作助手。"), "public");
  assert.equal(classifyDescBy("面向中文创作者的 AI 写作与改写工具，支持长文续写。", "写作助手"), "rewrite");
  assert.equal(classifyDescBy("任意描述", ""), "public");
  assert.equal(classifyDescBy("", "源描述"), "public");
});

test("isSaleEligible：风险、来源、长度、URL 四道闸", () => {
  const base = { descBy: "rewrite", desc: "面向中文创作者的 AI 写作与改写工具，支持长文续写、风格迁移、标题生成与多语言润色，适合公众号与小红书创作者。", riskLevel: "clean", url: "https://example.com" };
  assert.equal(isSaleEligible(base), true);
  assert.equal(isSaleEligible({ ...base, descBy: "public" }), false);
  assert.equal(isSaleEligible({ ...base, desc: "太短" }), false);
  assert.equal(isSaleEligible({ ...base, riskLevel: "medium" }), false);
  assert.equal(isSaleEligible({ ...base, url: "javascript:alert(1)" }), false);
});

test("selectSample：固定 100 条，高价值优先，其余按 urlKey 稳定", () => {
  const links = Array.from({ length: 150 }, (_, i) => ({
    urlKey: `k${String(i).padStart(3, "0")}`,
    url: `https://example.com/${i}`,
    descBy: "rewrite",
    desc: "这是一段足够长的站点描述，用于验证样品抽样规则是否稳定可靠，长度必须超过四十个字符才能进入可售包。",
    riskLevel: "clean",
    isHot: i < 3 ? 1 : 0,
    views: i,
  }));
  const sample = selectSample(links, 100, 10);
  assert.equal(sample.length, 100);
  // 同一份数据两次抽样结果必须一致
  assert.deepEqual(sample.map((l) => l.urlKey), selectSample(links, 100, 10).map((l) => l.urlKey));
  assert.equal(sample[0].isHot, 1);
});
