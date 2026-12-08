/**
 * 搜索聚合单测：六组目的地与站长工具是纯数据 + 纯函数，
 * 换地址时最容易出现「占位符漏替换」「站内被当成外链」，用断言兜住。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_ENGINES,
  SEARCH_GROUPS,
  WEBMASTER_TOOLS,
  buildEngineUrl,
  findEngine,
  groupOf,
} from "../src/data/search-engines.ts";

test("六组分组齐全，目的地 20+ 条", () => {
  assert.deepEqual(
    SEARCH_GROUPS.map((group) => group.label),
    ["站内", "常用", "工具", "社区", "生活", "求职"]
  );
  assert.ok(ALL_ENGINES.length >= 20, `目的地只有 ${ALL_ENGINES.length} 条`);
});

test("buildEngineUrl：站内返回空串，走本地 /search", () => {
  assert.equal(buildEngineUrl(findEngine("站内"), "配色"), "");
});

test("buildEngineUrl：有 {q} 的模板按 encodeURIComponent 替换", () => {
  const url = buildEngineUrl(findEngine("百度"), "在线 配色");
  assert.equal(url, "https://www.baidu.com/s?wd=%E5%9C%A8%E7%BA%BF%20%E9%85%8D%E8%89%B2");
});

test("buildEngineUrl：无占位符的站点（12306）回模板首页，不拼脏参数", () => {
  assert.equal(buildEngineUrl(findEngine("12306"), "北京"), "https://www.12306.cn/index/");
});

test("buildEngineUrl：空关键词回引擎首页，不让用户点出半截链接", () => {
  assert.equal(buildEngineUrl(findEngine("Google"), "   "), "https://www.google.com/search?q=");
});

test("findEngine / groupOf：脏标签回落站内，分组能反查", () => {
  assert.equal(findEngine("不存在的引擎").label, "站内");
  assert.equal(groupOf("BOSS直聘").label, "求职");
});

test("站长工具五项地址均为 https 绝对地址", () => {
  assert.equal(WEBMASTER_TOOLS.length, 5);
  for (const tool of WEBMASTER_TOOLS) {
    assert.match(tool.url, /^https:\/\//);
  }
});
