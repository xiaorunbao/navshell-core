/**
 * 定价目录单测：页面展示与下单校验共用同一份 SKU 目录，价格改动必须两处同源。
 * 这里锁住「四档齐全、定制单 50% 定金、未知 SKU 拒绝」三条硬约束。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSettings } from "../src/lib/settings-shared.ts";
import { findPricingSku, listPricingSkus } from "../src/lib/pricing.ts";

test("listPricingSkus：默认四档齐全且价格来自配置", () => {
  const skus = listPricingSkus(resolveSettings([]));
  assert.equal(skus.length, 4);
  assert.deepEqual(
    skus.map((sku) => sku.id),
    ["data-standard", "data-subscribe", "custom-import", "deploy-service"]
  );
  assert.equal(skus[0].price, 299);
  assert.equal(skus[1].price, 499);
  assert.equal(skus[2].price, 999);
  assert.equal(skus[3].price, 199);
});

test("listPricingSkus：定制单定金为总额 50%，其余无定金", () => {
  const skus = listPricingSkus(resolveSettings([]));
  const custom = skus.find((sku) => sku.id === "custom-import");
  assert.equal(custom?.deposit, 500);
  assert.equal(skus.find((sku) => sku.id === "data-standard")?.deposit, null);
});

test("listPricingSkus：后台改价即刻生效", () => {
  const skus = listPricingSkus(
    resolveSettings([{ keyName: "pricing.sku.standard", value: "399" }])
  );
  assert.equal(skus[0].price, 399);
});

test("findPricingSku：未知 SKU 返回 null，不放过白名单外的下单", () => {
  const settings = resolveSettings([]);
  assert.equal(findPricingSku(settings, "nope"), null);
  assert.equal(findPricingSku(settings, "data-subscribe")?.price, 499);
});
