-- 022 付费收录补「收款信息」（人工收款闭环）
--
-- 原来投稿待支付卡片只说「转账」，没告诉投稿人付给谁，闭环走不通。
-- 这里补两个配置项，由后台「站点设置 → 付费收录」维护：
--   payment.payee 收款方说明（微信号 / 支付宝账号 / 户名）
--   payment.qr    收款码图片地址（站内 /images/xxx.png 或 https 图床）
-- 只种空值，不覆盖已有配置（ON DUPLICATE KEY 只更新 remark）。
INSERT INTO `nav_setting` (`keyName`, `value`, `remark`) VALUES
  ('payment.payee', '', '收款方：微信号/支付宝账号/户名，展示在投稿待支付卡片'),
  ('payment.qr', '', '收款码图片地址：站内 /images/xxx.png 或 https 图床')
ON DUPLICATE KEY UPDATE `remark` = VALUES(`remark`);
