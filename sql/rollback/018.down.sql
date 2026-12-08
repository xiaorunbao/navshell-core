-- 018 回滚：恢复资讯 / 书籍入口与内容；二级面板保持原样（原状态即为 yn=0）
UPDATE `nav_block`
   SET `status`=1, `yn`=1, `updateTime`=NOW()
 WHERE `id` IN ('blk_04ea192a4617fcf2', 'blk_4c0db23110b15a94');

UPDATE `nav_category`
   SET `yn`=1, `updateTime`=NOW()
 WHERE `id` IN ('cat_418b03c91215cc91', 'cat_2aed5404c83f7a46');

UPDATE `nav_article` SET `yn`=1 WHERE `yn`=0;
UPDATE `nav_book` SET `yn`=1 WHERE `yn`=0;

UPDATE `nav_user`
   SET `nickname`='一为体验官', `updateTime`=NOW()
 WHERE `username`='demo' AND `nickname`='NavShell 体验官';
