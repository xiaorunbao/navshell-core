-- 010 回退：删除投稿表的到期/审计列（statusHistory 一并丢弃——审计历史无法还原）。
-- 注意：不回滚 010 的 status 旧值归一（pending/approved），旧值已不可考。
SET @schema := DATABASE();

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'statusHistory');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `statusHistory`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'expireAt');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP KEY `idx_nav_submission_expire`, DROP COLUMN `expireAt`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
