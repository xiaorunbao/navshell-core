-- 010：B2 人工收款闭环（T1-5）
-- 只扩现有 nav_site_submission，不建独立订单表；可重复执行。
-- 状态机：pending_payment(待支付) → pending_review(待审核) → live(上线) → expired(到期下架)
--         任何环节都可 → rejected(驳回)

SET @schema := DATABASE();

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'expireAt');
SET @sql := IF(@col = 0,
  'ALTER TABLE `nav_site_submission` ADD COLUMN `expireAt` datetime DEFAULT NULL COMMENT ''收录到期时间，live 状态后用于到期下架'' AFTER `rejectReason`, ADD KEY `idx_nav_submission_expire` (`status`, `expireAt`)',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site_submission' AND COLUMN_NAME = 'statusHistory');
SET @sql := IF(@col = 0,
  'ALTER TABLE `nav_site_submission` ADD COLUMN `statusHistory` json DEFAULT NULL COMMENT ''状态流转审计：每次变更追加 {from,to,by,note,at}'' AFTER `expireAt`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 旧值归一（只在还有旧值时执行，天然幂等）
UPDATE `nav_site_submission` SET `status`='pending_review' WHERE `status`='pending';
UPDATE `nav_site_submission` SET `status`='live' WHERE `status`='approved';
