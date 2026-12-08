-- 回退 016：移除溯源字段（数据包导出随之失效，回退前先确认无依赖）
ALTER TABLE `nav_site`
  DROP COLUMN `descBy`,
  DROP COLUMN `sourceUrl`;
