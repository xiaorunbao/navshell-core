/**
 * 次级导航热门排序单测：发布/更新/浏览/点赞 四种口径都不能把缺数据排到最前，
 * 也不能就地改动传入数组（热门 id 是共享数据）。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { HOT_SORT_MODES, sortHotSites } from "../src/lib/nav/secondary-sort.ts";

const site = (over) => ({
  id: over.id,
  slug: over.id,
  name: over.id,
  url: "https://example.com",
  desc: "",
  icon: "",
  tags: [],
  subs: [],
  views: "0",
  likes: "0",
  firstSeenAt: null,
  lastSeenAt: null,
  commentCount: 0,
  ...over,
});

test("四个筛选项齐备", () => {
  assert.deepEqual(
    HOT_SORT_MODES.map((item) => item.label),
    ["发布", "更新", "浏览", "点赞"]
  );
});

test("按浏览排序：字符串数字按数值比，不是按字典序", () => {
  const list = [site({ id: "a", views: "9" }), site({ id: "b", views: "100" }), site({ id: "c", views: "20" })];
  assert.deepEqual(
    sortHotSites(list, "views").map((item) => item.id),
    ["b", "c", "a"]
  );
});

test("按发布排序：时间缺失的排最后", () => {
  const list = [
    site({ id: "old", firstSeenAt: "2025-01-01T00:00:00.000Z" }),
    site({ id: "none", firstSeenAt: null }),
    site({ id: "new", firstSeenAt: "2026-06-01T00:00:00.000Z" }),
  ];
  assert.deepEqual(
    sortHotSites(list, "created").map((item) => item.id),
    ["new", "old", "none"]
  );
});

test("非法数字不产生 NaN 排序，且不改动原数组", () => {
  const list = [site({ id: "x", likes: "" }), site({ id: "y", likes: "12" }), site({ id: "z", likes: "abc" })];
  const sorted = sortHotSites(list, "likes");
  assert.deepEqual(
    sorted.map((item) => item.id),
    ["y", "x", "z"]
  );
  assert.equal(list[0].id, "x", "原数组顺序应保持不变");
});
