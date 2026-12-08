-- 021 回退：先删列再删表；事件表独立，删掉不影响线索/订单主数据
ALTER TABLE `nav_order`
  DROP KEY `idx_lead`,
  DROP KEY `idx_channel`,
  DROP COLUMN `leadId`,
  DROP COLUMN `channel`;

ALTER TABLE `nav_lead`
  DROP KEY `idx_channel`,
  DROP COLUMN `channel`;

DROP TABLE IF EXISTS `nav_funnel`;
