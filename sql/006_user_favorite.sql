-- 用户收藏表：登录用户的站点收藏落库，支持多端同步与真实收藏数统计
-- 字段风格与 nav_user / nav_site_comment 保持一致（camelCase + 审计字段 + yn 软删）

CREATE TABLE IF NOT EXISTS `nav_user_favorite` (
  `id` varchar(32) NOT NULL,
  `userId` varchar(32) NOT NULL,
  `siteId` varchar(32) NOT NULL,
  `createTime` datetime DEFAULT NULL,
  `createBy` varchar(64) DEFAULT NULL,
  `updateTime` datetime DEFAULT NULL,
  `updateBy` varchar(64) DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_favorite_user_site` (`userId`, `siteId`),
  KEY `idx_nav_favorite_site` (`siteId`, `yn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
