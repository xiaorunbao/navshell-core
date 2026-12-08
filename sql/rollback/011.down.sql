-- 011 的回退脚本：只删掉本版本新建的配置表。
-- 注意：会连带清空 nav_setting 里的客户配置，执行前确认已备份。
DROP TABLE IF EXISTS `nav_setting`;
