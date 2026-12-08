-- 019 管理员改为数据库字段：只有 nav_user.is_admin='Y' 才能进后台
-- 不再依赖 NAV_ADMIN_ACCOUNTS 或前端昵称；现有演示账号先设为 Y
ALTER TABLE `nav_user`
  ADD COLUMN `is_admin` CHAR(1) NOT NULL DEFAULT 'N' COMMENT 'Y=管理员，N=普通用户' AFTER `yn`;

UPDATE `nav_user`
   SET `is_admin`='Y', `updateTime`=NOW()
 WHERE `username`='demo';
