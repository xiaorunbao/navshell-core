-- 020：吊销种子库里公开的 demo1234 凭证
--
-- 背景：deploy/seed/init.sql 带了一条 demo 用户，密码摘要对应公开的 demo1234；
-- 019 又把 demo 设成管理员，导致任何拿源码包的人都能用默认口令进后台。
-- 这里只在「摘要确实是那把公开的默认密码」时吊销；已经自行改过密码的 demo 不受影响。
-- 容器启动流程会在 migrate 之后执行 set-admin-password.mjs，用 .env 里的
-- NAV_DEMO_ACCOUNT / NAV_DEMO_PASSWORD 重新建立管理员。

UPDATE `nav_user`
SET `passwordHash` = NULL,
    `is_admin` = 'N',
    `status` = 0,
    `updateTime` = NOW(),
    `updateBy` = 'security-020'
WHERE `username` = 'demo'
  AND `passwordHash` LIKE 'scrypt$2789b12bf5592d0d1c551d3bfa152055$%';
