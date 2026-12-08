-- 旧 URL 301 映射：清空 nav.iowen.cn 采集数据后，原 104 条 /sites/*.html 需要 301 到新站
-- 由 scripts/import-nav-data.mjs --mode redirects 生成，并同步导出 src/data/nav-redirects.json

CREATE TABLE IF NOT EXISTS `nav_slug_redirect` (
  `id` varchar(32) NOT NULL,
  `oldSlug` varchar(64) NOT NULL COMMENT '旧 id，如 h139',
  `targetType` varchar(16) NOT NULL COMMENT 'site / home',
  `targetSlug` varchar(64) DEFAULT NULL,
  `reason` varchar(32) DEFAULT NULL COMMENT 'host-match / manual / fallback',
  `createTime` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_slug_redirect_old` (`oldSlug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
