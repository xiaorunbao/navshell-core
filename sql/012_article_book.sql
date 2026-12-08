-- 012：社区资讯 / 书籍期刊入库（替代 data/featured.ts 硬编码 + 原型外链）
CREATE TABLE IF NOT EXISTS `nav_article` (
  `id` VARCHAR(32) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `body` MEDIUMTEXT NULL,
  `sub` VARCHAR(32) NOT NULL DEFAULT '',
  `tags` VARCHAR(255) NOT NULL DEFAULT '',
  `thumb` VARCHAR(255) NOT NULL DEFAULT '',
  `sourceUrl` VARCHAR(500) NULL,
  `sourceName` VARCHAR(64) NULL,
  `publishedAt` DATETIME NULL,
  `views` VARCHAR(16) NOT NULL DEFAULT '0',
  `likes` VARCHAR(16) NOT NULL DEFAULT '0',
  `sort` INT NOT NULL DEFAULT 0,
  `yn` TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_article_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `nav_book` (
  `id` VARCHAR(32) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `body` MEDIUMTEXT NULL,
  `sub` VARCHAR(32) NOT NULL DEFAULT '',
  `tags` VARCHAR(255) NOT NULL DEFAULT '',
  `cover` VARCHAR(255) NOT NULL DEFAULT '',
  `author` VARCHAR(120) NULL,
  `sourceUrl` VARCHAR(500) NULL,
  `sort` INT NOT NULL DEFAULT 0,
  `yn` TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_book_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `nav_article` (`id`,`slug`,`title`,`description`,`sub`,`tags`,`thumb`,`sourceUrl`,`sourceName`,`publishedAt`,`views`,`likes`,`sort`)
VALUES
 ('hologram','hologram','科幻电影中的「全息影像」是交互设计的未来么？','未来是蓝色透明的全息图吗？科幻电影喜欢炫耀技术的巨大飞跃，《阿凡达》里的蜘蛛型机器人能在数周内搭建一整座城市。','科技','全息影像,科幻','/media/articles/article-1.jpg','https://nav.iowen.cn/1305.html','原型来源','2023-02-23 19:10:04','11.6K','0',1),
 ('diaomei','diaomei','虚拟人雕妹超多福利等你来一一解锁，EP 单曲 MV《斑斓》今日首发','情人节当天，虚拟人雕妹在社交平台及两大音乐平台发布个人首支歌曲《斑斓》MV，用歌声回馈粉丝的喜爱与支持。','资讯','虚拟人,情人节','/media/articles/article-2.jpg','https://nav.iowen.cn/1297.html','原型来源','2024-02-20 19:42:35','4.3K','0',2),
 ('bingdwendwen','bingdwendwen','由“冰墩墩”引发的思考：21世纪的智能时代','北京冬奥会吉祥物“冰墩墩”火了，连设计者都未曾料到它会像福娃一样被全民喜爱，冰壳与熊猫的组合成了现象级符号。','科技','冰墩墩,智能','/media/articles/article-3.jpg','https://nav.iowen.cn/992.html','原型来源','2022-02-11 02:24:54','6K','0',3),
 ('douyin-algorithm','douyin-algorithm','抖音新算法来了','有消息称抖音正在内测新算法，推荐逻辑将从“账号标签”机制转向“粉丝成长”机制，不少账号出现流量腰斩与粉丝下滑。','资讯','抖音,算法','/media/articles/article-4.jpg','https://nav.iowen.cn/1006.html','原型来源','2022-02-11 02:30:51','6.2K','0',4),
 ('black-hole','black-hole','为什么所有星系的中央，都存在着一个黑洞？','在 138 亿光年的可观测宇宙里约有 1200 多亿个星系，每个星系平均拥有 1000 亿颗恒星，而它们的中央都存在大质量黑洞。','科技','宇宙,星系,黑洞','/media/articles/article-5.jpg','https://nav.iowen.cn/998.html','原型来源','2022-02-11 02:24:39','3.4K','0',5),
 ('xuanxiaoer','xuanxiaoer','宣小二：媒体发稿与短视频矩阵发布平台','基于 AI 驱动的企业自助式投放平台，支持媒体发稿、自媒体分发与短视频矩阵发布，官方网址 xuanxiaoer.com。','资讯','发稿,媒体','/media/articles/article-6.jpg','https://nav.iowen.cn/1630.html','原型来源','2025-01-06 00:46:05','4.6K','0',6)
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`), `description`=VALUES(`description`), `thumb`=VALUES(`thumb`), `sort`=VALUES(`sort`);

INSERT INTO `nav_book` (`id`,`slug`,`title`,`description`,`sub`,`tags`,`cover`,`author`,`sourceUrl`,`sort`)
VALUES
 ('solaris','solaris','索拉里斯星','波兰科幻大师莱姆代表作，塔可夫斯基《飞向太空》原著小说','书籍','科幻','/media/books/book-1.jpg','斯坦尼斯瓦夫·莱姆','https://nav.iowen.cn/book/1366.html',1),
 ('fhm','fhm','男人装','全球真性情男性杂志，国际男性杂志市场的当红刊物','期刊','期刊','/media/books/book-2.jpg','','https://nav.iowen.cn/book/532.html',2),
 ('chinese-art','chinese-art','中国艺术史','最好的中国艺术史入门书，牛津、耶鲁、普林斯顿沿用 40 年之经典读本','书籍','艺术','/media/books/book-3.jpg','迈克尔·苏立文','https://nav.iowen.cn/book/546.html',3),
 ('fusheng-liuji','fusheng-liuji','浮生六记','清人沈复以家居生活与浪游见闻写成的自传体散文，中国文学史上的一支奇葩','书籍','文学','/media/books/book-4.jpg','沈复','https://nav.iowen.cn/book/541.html',4),
 ('kacho-fugetsu','kacho-fugetsu','花鸟风月日本史','不谈自然风物，何来日式美学！','书籍','美学','/media/books/book-5.jpg','','https://nav.iowen.cn/book/543.html',5),
 ('little-prince','little-prince','小王子','这是一本足以让您永葆童心的不朽经典，被全球亿万读者誉为人生必读书','书籍','经典','/media/books/book-6.jpg','圣埃克苏佩里','https://nav.iowen.cn/book/539.html',6),
 ('meet-again','meet-again','再次遇见你','那个你念念不忘的人，总有一天会与你再次相遇','书籍','小说','/media/books/book-7.jpg','','https://nav.iowen.cn/book/534.html',7),
 ('seventh-day','seventh-day','第七天','浓雾弥漫之时，我走出了出租屋，在空虚混沌的城市里孑孓而行','书籍','小说','/media/books/book-8.jpg','余华','https://nav.iowen.cn/book/531.html',8)
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`), `description`=VALUES(`description`), `cover`=VALUES(`cover`), `sort`=VALUES(`sort`);
