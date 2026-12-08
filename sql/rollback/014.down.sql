-- 014 回滚：移除页脚署名配置键
DELETE FROM `nav_setting` WHERE `keyName` = 'brand.credit';
