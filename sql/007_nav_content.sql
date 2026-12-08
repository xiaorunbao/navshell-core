-- 0.1 站点数据入库：内容表（站点 / 分类 / 区块 / 标签 / 广告 / 导入批次）
-- 风格对齐既有业务表：camelCase + 审计字段（createTime/createBy/updateTime/updateBy）+ yn 软删
-- 全部 IF NOT EXISTS，可重复执行（init-db 顺序执行 sql/*.sql）

-- 站点条目（唯一真源）
CREATE TABLE IF NOT EXISTS `nav_site` (
  `id` varchar(32) NOT NULL,
  `slug` varchar(64) NOT NULL COMMENT '路由片段，不含 .html',
  `name` varchar(128) NOT NULL,
  `url` varchar(1024) NOT NULL COMMENT '清洗后的对外地址（已剥追踪参数）',
  `urlKey` varchar(512) NOT NULL COMMENT '归一化地址：小写、去 www、去尾斜杠、去 query',
  `host` varchar(255) NOT NULL DEFAULT '',
  `description` varchar(2000) DEFAULT NULL,
  `icon` varchar(1024) DEFAULT NULL,
  `status` int NOT NULL DEFAULT 1 COMMENT '1 上线 / 0 下架 / 2 待审',
  `urlKind` varchar(16) NOT NULL DEFAULT 'official' COMMENT 'official / affiliate / unknown',
  `riskLevel` varchar(16) NOT NULL DEFAULT 'clean' COMMENT 'clean / low / medium / high',
  `views` int NOT NULL DEFAULT 0 COMMENT '累计浏览，由埋点聚合回填',
  `likes` int NOT NULL DEFAULT 0,
  `favCount` int NOT NULL DEFAULT 0,
  `isHot` int NOT NULL DEFAULT 0,
  `sort` int NOT NULL DEFAULT 0,
  `sourceKey` varchar(64) DEFAULT NULL COMMENT '采集源标识，如 ai-bot / seed',
  `sourceUrlKey` varchar(512) DEFAULT NULL COMMENT '采集侧原始地址，用于增量对齐',
  `importBatch` varchar(32) DEFAULT NULL,
  `firstSeenAt` datetime DEFAULT NULL,
  `lastSeenAt` datetime DEFAULT NULL,
  `createTime` datetime DEFAULT NULL,
  `createBy` varchar(64) DEFAULT NULL,
  `updateTime` datetime DEFAULT NULL,
  `updateBy` varchar(64) DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_site_slug` (`slug`),
  UNIQUE KEY `uk_nav_site_url_key` (`urlKey`),
  KEY `idx_nav_site_hot` (`isHot`, `sort`),
  KEY `idx_nav_site_source` (`sourceKey`, `sourceUrlKey`),
  KEY `idx_nav_site_status` (`status`, `yn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 站点分类（层级树；ai-bot 的 18 个大类落这张表）
CREATE TABLE IF NOT EXISTS `nav_category` (
  `id` varchar(32) NOT NULL,
  `parentId` varchar(32) DEFAULT NULL,
  `name` varchar(128) NOT NULL,
  `slug` varchar(128) NOT NULL,
  `icon` varchar(64) DEFAULT NULL,
  `level` int NOT NULL DEFAULT 1,
  `sort` int NOT NULL DEFAULT 0,
  `siteCount` int NOT NULL DEFAULT 0 COMMENT '去重站点数，聚合回填',
  `createTime` datetime DEFAULT NULL,
  `updateTime` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_category_slug` (`parentId`, `slug`),
  KEY `idx_nav_category_sort` (`level`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 站点-分类多对多：同一条工具可归属多个分类（ai-bot 1520 条归属 / 450 站点）
CREATE TABLE IF NOT EXISTS `nav_site_category` (
  `id` varchar(32) NOT NULL,
  `siteId` varchar(32) NOT NULL,
  `categoryId` varchar(32) NOT NULL,
  `sort` int NOT NULL DEFAULT 0,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_site_category` (`siteId`, `categoryId`),
  KEY `idx_nav_site_category_cat` (`categoryId`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 分组容器：首页区块 / 次级面板 / 侧边导航（blocks / panels / sidebarItems 三套视图合一）
CREATE TABLE IF NOT EXISTS `nav_block` (
  `id` varchar(32) NOT NULL,
  `blockKey` varchar(64) NOT NULL COMMENT '稳定 key，如 recommend / ai-writing',
  `title` varchar(128) NOT NULL,
  `icon` varchar(64) DEFAULT NULL,
  `surface` varchar(16) NOT NULL DEFAULT 'home' COMMENT 'home / secondary / sidebar',
  `layout` varchar(16) NOT NULL DEFAULT 'site' COMMENT 'site / article / book，替代按 id 硬编码特判',
  `categoryId` varchar(32) DEFAULT NULL COMMENT '与分类绑定时用于取站点',
  `limit` int NOT NULL DEFAULT 8 COMMENT '首屏展示条数',
  `status` int NOT NULL DEFAULT 1,
  `sort` int NOT NULL DEFAULT 0,
  `createTime` datetime DEFAULT NULL,
  `updateTime` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_block_key` (`surface`, `blockKey`),
  KEY `idx_nav_block_sort` (`surface`, `status`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 区块下的小类 tab（ai-bot 的子分类均为「全部工具/精选工具」，该表初期为空，保留能力）
CREATE TABLE IF NOT EXISTS `nav_block_tab` (
  `id` varchar(32) NOT NULL,
  `blockId` varchar(32) NOT NULL,
  `tabKey` varchar(64) NOT NULL COMMENT '与站点标签匹配用的 key',
  `label` varchar(64) NOT NULL,
  `sort` int NOT NULL DEFAULT 0,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_block_tab` (`blockId`, `tabKey`),
  KEY `idx_nav_block_tab_sort` (`blockId`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 站点在区块中的归属与顺序
CREATE TABLE IF NOT EXISTS `nav_site_block` (
  `id` varchar(32) NOT NULL,
  `blockId` varchar(32) NOT NULL,
  `siteId` varchar(32) NOT NULL,
  `sort` int NOT NULL DEFAULT 0,
  `createTime` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_site_block` (`blockId`, `siteId`),
  KEY `idx_nav_site_block_sort` (`blockId`, `sort`),
  KEY `idx_nav_site_block_site` (`siteId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 标签：keyword 语义标签 / sub 子分类标签 / category 分类标签（分类当标签时使用）
CREATE TABLE IF NOT EXISTS `nav_tag` (
  `id` varchar(32) NOT NULL,
  `name` varchar(64) NOT NULL,
  `slug` varchar(64) NOT NULL,
  `kind` varchar(16) NOT NULL DEFAULT 'keyword' COMMENT 'keyword / sub / category',
  `siteCount` int NOT NULL DEFAULT 0,
  `sort` int NOT NULL DEFAULT 0,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_tag_kind_name` (`kind`, `name`),
  UNIQUE KEY `uk_nav_tag_slug` (`kind`, `slug`),
  KEY `idx_nav_tag_count` (`siteCount`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `nav_site_tag` (
  `id` varchar(32) NOT NULL,
  `siteId` varchar(32) NOT NULL,
  `tagId` varchar(32) NOT NULL,
  `sort` int NOT NULL DEFAULT 0,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_nav_site_tag` (`siteId`, `tagId`),
  KEY `idx_nav_site_tag_tag` (`tagId`, `yn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 广告位（0.2 后台启用，0.1 先建表占位）
CREATE TABLE IF NOT EXISTS `nav_ad` (
  `id` varchar(32) NOT NULL,
  `position` varchar(32) NOT NULL COMMENT 'home_top / right_rail / detail_side',
  `title` varchar(128) NOT NULL,
  `image` varchar(1024) DEFAULT NULL,
  `url` varchar(1024) DEFAULT NULL,
  `startAt` datetime DEFAULT NULL,
  `endAt` datetime DEFAULT NULL,
  `status` int NOT NULL DEFAULT 1,
  `sort` int NOT NULL DEFAULT 0,
  `createTime` datetime DEFAULT NULL,
  `updateTime` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_nav_ad_position` (`position`, `status`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 导入批次台账：幂等 / 回滚 / 追溯
CREATE TABLE IF NOT EXISTS `nav_import_batch` (
  `id` varchar(32) NOT NULL,
  `sourceKey` varchar(64) NOT NULL,
  `mode` varchar(16) NOT NULL COMMENT 'seed / crawler / resync',
  `artifact` varchar(255) DEFAULT NULL,
  `total` int NOT NULL DEFAULT 0,
  `inserted` int NOT NULL DEFAULT 0,
  `updated` int NOT NULL DEFAULT 0,
  `skipped` int NOT NULL DEFAULT 0,
  `riskBlocked` int NOT NULL DEFAULT 0,
  `status` varchar(16) NOT NULL DEFAULT 'running' COMMENT 'running / ok / failed',
  `detail` json DEFAULT NULL,
  `startedAt` datetime DEFAULT NULL,
  `finishedAt` datetime DEFAULT NULL,
  `yn` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_nav_import_batch_source` (`sourceKey`, `startedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
