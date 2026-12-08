-- 015 订单台账 + 四档 SKU 价格（G3 可收钱）
-- 与投稿收录单（nav_site_submission）分离：这里是数据包/订阅/定制/代部署的销售订单。
CREATE TABLE IF NOT EXISTS `nav_order` (
  `id` varchar(40) NOT NULL COMMENT '订单号 ORD_xxx',
  `sku` varchar(32) NOT NULL COMMENT 'SKU 标识：data-standard / data-subscribe / custom-import / deploy-service',
  `skuName` varchar(64) NOT NULL COMMENT '下单时的 SKU 名称快照',
  `amount` decimal(10,2) NOT NULL COMMENT '应付总额（元）',
  `depositAmount` decimal(10,2) DEFAULT NULL COMMENT '定金（元）；定制单为 50%，其余为空',
  `contact` varchar(255) NOT NULL COMMENT '联系方式（微信/邮箱/手机）',
  `domain` varchar(255) DEFAULT NULL COMMENT '客户站点域名（定制/代部署用）',
  `note` varchar(500) DEFAULT NULL COMMENT '客户备注',
  `status` varchar(24) NOT NULL DEFAULT 'created' COMMENT 'created/paid/delivered/refunded/cancelled',
  `paymentStatus` varchar(24) NOT NULL DEFAULT 'unpaid' COMMENT 'unpaid/paid/refunded',
  `deliverUrl` varchar(1024) DEFAULT NULL COMMENT '数据包下载链接或交付说明地址',
  `deliverNote` varchar(500) DEFAULT NULL COMMENT '交付备注',
  `paidTime` datetime DEFAULT NULL,
  `deliverTime` datetime DEFAULT NULL,
  `userId` varchar(40) DEFAULT NULL COMMENT '登录用户 id，游客为空',
  `createTime` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createBy` varchar(64) NOT NULL DEFAULT 'guest',
  `updateTime` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updateBy` varchar(64) NOT NULL DEFAULT 'guest',
  `statusHistory` json DEFAULT NULL COMMENT '状态流转审计，JSON_ARRAY_APPEND 追加',
  `yn` tinyint NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_order_status` (`status`,`createTime`),
  KEY `idx_order_sku` (`sku`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='数据包/订阅/定制/代部署订单台账';

-- 价格只种一次，已有值不被覆盖（后台改价后重跑迁移不会打回原价）
INSERT INTO `nav_setting` (`keyName`,`value`,`remark`) VALUES
  ('pricing.sku.standard','299','标准数据包（一次性，全量 874 条 + 1 次季度更新）'),
  ('pricing.sku.subscribe','499','年度订阅（一年 4 次更新，含同构迁移指导）'),
  ('pricing.sku.custom','999','定制采集（300 条起，含 1 次调整）'),
  ('pricing.sku.deploy','199','代部署（远程协助上线，含域名解析指导）')
ON DUPLICATE KEY UPDATE `remark`=VALUES(`remark`), `yn`=1;
