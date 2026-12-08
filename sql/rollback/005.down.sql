-- 005 回退：删除投稿表的付费/审核列（逐列条件删除，幂等）
SET @schema := DATABASE();

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'paymentStatus');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `paymentStatus`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'paymentAmount');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `paymentAmount`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'paymentOrderNo');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `paymentOrderNo`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'paidTime');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `paidTime`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'approveTime');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `approveTime`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'approveBy');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `approveBy`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'rejectReason');
SET @sql := IF(@col > 0, 'ALTER TABLE `nav_site_submission` DROP COLUMN `rejectReason`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
