-- 018 下线社区资讯 / 书籍期刊：两块的卡片内容都来自外部原型站，保留会污染产品口径
-- 处理方式：内容与入口统一 yn=0（可回滚），不物理删除历史数据
UPDATE `nav_block`
   SET `status`=0, `yn`=0, `updateTime`=NOW()
 WHERE `blockKey` IN ('community', 'books');

UPDATE `nav_category`
   SET `yn`=0, `updateTime`=NOW()
 WHERE `slug` IN ('community', 'books');

UPDATE `nav_article` SET `yn`=0 WHERE `yn`=1;
UPDATE `nav_book` SET `yn`=0 WHERE `yn`=1;

-- 演示账号昵称从旧站口径改成产品口径，登录后右上角不再出现「一为体验官」
UPDATE `nav_user`
   SET `nickname`='NavShell 体验官', `updateTime`=NOW()
 WHERE `username`='demo' AND `nickname`='一为体验官';
