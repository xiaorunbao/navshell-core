-- 019 回滚：删除 is_admin 字段，管理员判定回退到旧逻辑
ALTER TABLE `nav_user` DROP COLUMN `is_admin`;
