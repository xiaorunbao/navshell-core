/**
 * 公开版投稿付费配置（导出时替换云端实现，路径不变）。
 *
 * 公开版不带收款能力：没有支付渠道、没有订单表，接上收款只会给自部署的人添麻烦。
 * 投稿走免费审核流程；想加付费置顶，自己接一个支付服务再打开 enabled 即可。
 */
export async function getPaymentConfig() {
  return {
    enabled: false,
    amount: null as string | null,
    currency: "CNY",
    payee: "",
    qr: "",
  };
}