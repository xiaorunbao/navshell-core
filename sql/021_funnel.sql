-- 021 获客漏斗：事件表 + 线索/订单渠道归因（G5 可判定）
--
-- 背景：验证付费意愿需要四段可计算的数据
--   落地页访问(start_view) → 留资(lead_submit) → 样品/源码下载(download) → 下单(order_create)
-- 之前只有 nav_lead / nav_order 两张结果表，既没有下载记录，也无法把订单回溯到渠道与线索。
-- 这里补一张只追加的事件表，并给线索/订单加 channel、leadId，保持旧表结构不动（可回退）。

CREATE TABLE IF NOT EXISTS `nav_funnel` (
  `id` varchar(40) NOT NULL COMMENT '事件 id fun_xxx',
  `eventType` varchar(24) NOT NULL COMMENT 'start_view / lead_submit / download / order_create',
  `channel` varchar(64) NOT NULL DEFAULT 'direct' COMMENT 'utm_source / 来源域名 / direct',
  `path` varchar(160) DEFAULT NULL COMMENT '发生页面路径',
  `leadId` varchar(40) DEFAULT NULL COMMENT '关联线索 id',
  `orderId` varchar(40) DEFAULT NULL COMMENT '关联订单号',
  `ipHash` char(64) DEFAULT NULL COMMENT 'IP 的 sha256，不存明文',
  `userAgent` varchar(500) DEFAULT NULL,
  `createTime` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `yn` tinyint NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_event_time` (`eventType`,`createTime`),
  KEY `idx_channel_time` (`channel`,`createTime`),
  KEY `idx_lead` (`leadId`),
  KEY `idx_order` (`orderId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='获客漏斗事件（只追加）';

-- 线索补渠道：contact 与 source 保留原语义，channel 专门放投放来源
ALTER TABLE `nav_lead`
  ADD COLUMN `channel` varchar(64) NOT NULL DEFAULT 'direct' COMMENT '投放渠道：utm_source/来源域名' AFTER `source`,
  ADD KEY `idx_channel` (`channel`);

-- 订单补渠道与线索：下单时从 cookie 回填，用来算「试用→付费」并回溯投放
ALTER TABLE `nav_order`
  ADD COLUMN `channel` varchar(64) NOT NULL DEFAULT 'direct' COMMENT '下单渠道，用于投放归因' AFTER `contact`,
  ADD COLUMN `leadId` varchar(40) DEFAULT NULL COMMENT '来源线索 id，游客下单时可为空' AFTER `channel`,
  ADD KEY `idx_channel` (`channel`),
  ADD KEY `idx_lead` (`leadId`);
