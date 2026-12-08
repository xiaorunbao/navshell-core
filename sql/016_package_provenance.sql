-- 016 数据包溯源字段：descBy（描述来源）与 sourceUrl（来源页）
-- 存量站点默认 public：历史描述来自公开页面，未标注为自写/改写前不得当作可售内容。
ALTER TABLE `nav_site`
  ADD COLUMN `descBy` varchar(16) NOT NULL DEFAULT 'public' COMMENT 'own/rewrite/public' AFTER `riskLevel`,
  ADD COLUMN `sourceUrl` varchar(1024) DEFAULT NULL COMMENT '描述与条目的来源页' AFTER `iconStatus`;
