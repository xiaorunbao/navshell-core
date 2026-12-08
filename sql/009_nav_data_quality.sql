-- 009：S1 数据闸门（T1-1）
-- 只新增列与表，不改 007 里的旧定义；全部可重复执行（init-db 按文件名顺序执行 sql/*.sql）。
-- iconStatus 语义：
--   pending：尚未采集（新导入默认）
--   ok     ：已拿到真实站点图标并落本地
--   missing：抓取失败重试耗尽，icon 指向本地生成的占位砖（不是全站统一默认图）
-- icon 为空并不代表 iconStatus=pending，两者分别描述「展示用地址」与「真实图标是否到手」。

SET @schema := DATABASE();

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'nav_site' AND COLUMN_NAME = 'iconStatus');
SET @sql := IF(@col = 0,
  'ALTER TABLE `nav_site` ADD COLUMN `iconStatus` varchar(16) NOT NULL DEFAULT ''pending'' AFTER `icon`, ADD KEY `idx_nav_site_icon_status` (`iconStatus`)',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 拒绝台账：字段校验失败的数据逐条留痕，不静默丢弃、也不中断整批。
CREATE TABLE IF NOT EXISTS `nav_import_reject` (
  `id` varchar(32) NOT NULL,
  `batchId` varchar(32) DEFAULT NULL COMMENT '所属导入批次，dry-run 时为空',
  `sourceKey` varchar(64) NOT NULL,
  `siteKey` varchar(255) DEFAULT NULL COMMENT 'urlKey 或 slug，便于定位原始条目',
  `name` varchar(128) DEFAULT NULL,
  `url` varchar(1024) DEFAULT NULL,
  `reasons` varchar(500) NOT NULL COMMENT '分号分隔的失败原因',
  `payload` json DEFAULT NULL COMMENT '原始条目快照，便于修复后重跑',
  `createTime` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_nav_import_reject_batch` (`batchId`),
  KEY `idx_nav_import_reject_source` (`sourceKey`, `createTime`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
