-- 014 · 页脚署名配置（许可默认保留署名）
-- 只新增配置键，不改动任何既有品牌配置，升级不会覆盖客户品牌。
INSERT INTO `nav_setting` (`keyName`, `value`, `remark`) VALUES
  ('brand.credit', 'Powered by NavShell', '页脚许可署名，留空不展示；持有商业数据包授权可清空')
ON DUPLICATE KEY UPDATE `remark` = VALUES(`remark`);
