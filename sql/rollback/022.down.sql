-- 022 回退：删除收款信息配置项
DELETE FROM `nav_setting` WHERE `keyName` IN ('payment.payee', 'payment.qr');
