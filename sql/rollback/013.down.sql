-- 013 回退：移除投稿表的用户关联列
ALTER TABLE `nav_site_submission`
  DROP INDEX `idx_nav_submission_user`,
  DROP COLUMN `userId`;
