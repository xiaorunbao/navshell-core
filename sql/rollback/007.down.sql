-- 007 回退：删除分类/区块/标签/广告/导入台账结构。
-- 注意：不删 `nav_site`——它是核心数据表，只是本版本一并创建的，回退到 007 之前的环境本来就无站点数据。
DROP TABLE IF EXISTS `nav_import_batch`;
DROP TABLE IF EXISTS `nav_ad`;
DROP TABLE IF EXISTS `nav_site_tag`;
DROP TABLE IF EXISTS `nav_tag`;
DROP TABLE IF EXISTS `nav_site_block`;
DROP TABLE IF EXISTS `nav_block_tab`;
DROP TABLE IF EXISTS `nav_block`;
DROP TABLE IF EXISTS `nav_site_category`;
DROP TABLE IF EXISTS `nav_category`;
