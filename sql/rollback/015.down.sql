-- 回退 015：删除订单台账与四档价格键（价格配置删除前请确认无订单引用）
DROP TABLE IF EXISTS `nav_order`;
DELETE FROM `nav_setting` WHERE `keyName` IN (
  'pricing.sku.standard','pricing.sku.subscribe','pricing.sku.custom','pricing.sku.deploy'
);
