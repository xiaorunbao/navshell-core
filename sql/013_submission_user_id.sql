-- 013：投稿归属用户化（P0）
-- ?mine=1 原先按 contact 字符串匹配（listSubmissionsByContact），同名联系方式即可串号；
-- 本版加 userId 列（nav_user.id），游客投稿为 NULL，查询侧改走 userId。
ALTER TABLE `nav_site_submission`
  ADD COLUMN `userId` varchar(64) DEFAULT NULL COMMENT '投稿人用户 id（nav_user.id），游客投稿为 NULL' AFTER `contact`,
  ADD INDEX `idx_nav_submission_user` (`userId`);
