-- 009 回退：删除拒绝台账表 + 条件删除 nav_site.iconStatus 列
DROP TABLE IF EXISTS `nav_import_reject`;

SET @schema := DATABASE();
SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site' AND COLUMN_NAME = 'iconStatus');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site` DROP KEY `idx_nav_site_icon_status`, DROP COLUMN `iconStatus`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
