-- 011 · 全站可配置项（T3-1）
-- 交付时换品牌不靠改代码：后台或 SQL 改这张表即可；读取侧有 5 分钟缓存。
CREATE TABLE IF NOT EXISTS `nav_setting` (
  `keyName` varchar(64) NOT NULL COMMENT '配置键，小写点分命名',
  `value` text DEFAULT NULL COMMENT '配置值，统一按字符串存，读取侧按类型解析',
  `remark` varchar(255) DEFAULT NULL COMMENT '给人看的说明',
  `createTime` datetime DEFAULT CURRENT_TIMESTAMP,
  `updateTime` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `yn` tinyint NOT NULL DEFAULT 1,
  PRIMARY KEY (`keyName`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='全站配置（品牌/主题/备案/付费）';

INSERT INTO `nav_setting` (`keyName`, `value`, `remark`) VALUES
  ('brand.name', 'NavShell', '品牌名，出现在标题后缀、页脚与关于页'),
  ('brand.upper', 'NAVSHELL', '品牌大写展示形式，登录页标签用'),
  ('brand.title', 'NavShell · 开箱即用的导航站', '首页 <title>'),
  ('brand.description', '一个开箱即用的导航站：自带后台、投稿与评论审核、配置化贴牌与一键部署，数据包可选。', '首页 description 与关于页正文'),
  ('brand.credit', 'Powered by NavShell', '页脚许可署名，留空不展示'),
  ('brand.logo', '', '浅色主题字标路径（public 下）；留空用文字字标'),
  ('brand.logoDark', '', '深色主题反白字标路径；留空复用浅色字标'),
  ('theme.primary', '#f1404b', '主题主色，注入 --brand / --primary / --ring'),
  ('site.url', '', '站点根地址（含协议，不带尾斜杠）；留空则用 APP_URL'),
  ('site.icp', '', '备案号，留空则不渲染备案信息'),
  ('site.icpLink', 'https://beian.miit.gov.cn/', '备案号外链'),
  ('payment.enabled', 'false', '付费收录开关'),
  ('payment.amount', '199', '付费收录价格（元）'),
  ('setup.done', '0', '初始化向导是否已完成（T3-5 用）'),
  ('license.domain', '', '授权域名（T3-5 占位）')
ON DUPLICATE KEY UPDATE `remark` = VALUES(`remark`);
