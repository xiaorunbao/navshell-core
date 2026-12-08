-- 017 样品领取线索：落地页表单留资 + 样品下载令牌
CREATE TABLE `nav_lead` (
  `id` varchar(32) NOT NULL COMMENT '线索 ID',
  `contact` varchar(255) NOT NULL COMMENT '微信/邮箱/手机',
  `intent` varchar(32) NOT NULL DEFAULT 'sample' COMMENT 'sample/source/consult',
  `role` varchar(32) DEFAULT NULL COMMENT '个人站长/企业客户/开发者/其他',
  `useCase` varchar(500) DEFAULT NULL COMMENT '用途说明',
  `source` varchar(64) DEFAULT NULL COMMENT '来源页面',
  `sampleVersion` varchar(64) DEFAULT NULL COMMENT '领取的样品版本',
  `ipHash` char(64) DEFAULT NULL COMMENT 'IP 哈希，仅用于防刷',
  `userAgent` varchar(500) DEFAULT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'new' COMMENT 'new/contacted/converted/invalid',
  `note` varchar(500) DEFAULT NULL,
  `createTime` datetime NOT NULL,
  `updateTime` datetime NOT NULL,
  `yn` tinyint NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_lead_create` (`createTime`),
  KEY `idx_lead_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='样品领取与销售线索';
