import type { NavSettings } from "@/lib/settings-shared";

/**
 * 四档 SKU 目录（G3）：
 * 价格全部来自 nav_setting（`pricing.sku.*`），这里只放名称/卖点/交付口径。
 * 页面与下单接口共用同一份目录，避免「页面显示 299、接口按 199 收钱」。
 */
export type SkuId = "data-standard" | "data-subscribe" | "custom-import" | "deploy-service";

export type PricingSku = {
  id: SkuId;
  name: string;
  /** 应付总额（元） */
  price: number;
  /** 定金（元）：仅定制单按 50% 收，其余为 null */
  deposit: number | null;
  /** 计价口径：一次性 / 年 / 起 */
  unit: string;
  tagline: string;
  /** 一句话说清「这档适合谁」，比参数列表更快帮用户排除 */
  audience: string;
  features: string[];
  cta: string;
  /** 下单时是否必须填站点域名 */
  requiresDomain: boolean;
  badge?: string;
};

type SkuTemplate = Omit<PricingSku, "price" | "deposit"> & {
  priceField: "priceStandard" | "priceSubscribe" | "priceCustom" | "priceDeploy";
};

const CATALOG: SkuTemplate[] = [
  {
    id: "data-standard",
    name: "标准数据包",
    priceField: "priceStandard",
    unit: "一次性",
    tagline: "可售站点数据，导入即可上线",
    audience: "适合想一次上线、自己维护的站长",
    features: [
      "508 条可售条目（已做描述版权体检）+ 图标齐全",
      "JSON 数据包 + SHA-256 校验和，附导入脚本",
      "含 1 次季度更新，版本号标注",
      "允许商用，禁止转售数据包",
    ],
    cta: "购买标准包",
    requiresDomain: false,
    // 主推位给最低门槛的成交档：¥299 一次性比 ¥499 订阅更容易迈第一步，订阅随后加购
    badge: "最受欢迎",
  },
  {
    id: "data-subscribe",
    name: "年度订阅",
    priceField: "priceSubscribe",
    unit: "年",
    tagline: "每季更新，持续跟进新站点",
    audience: "适合长期运营、要跟榜单更新的站",
    features: [
      "一年 4 次版本更新（约 +40~80 条/季）",
      "含同构迁移指导（旧站数据映射）",
      "新增区块/标签随包同步",
      "续费按年计，随时可停",
    ],
    cta: "订阅一年",
    requiresDomain: false,
  },
  {
    id: "custom-import",
    name: "定制采集",
    priceField: "priceCustom",
    unit: "300 条起",
    tagline: "按你的行业与字段口径定制",
    audience: "适合垂直行业、字段有特殊要求的客户",
    features: [
      "300 条起，按行业/地域/标签筛选",
      "含 1 次字段或范围调整",
      "先付 50% 定金，交付前结清尾款",
      "源站与描述来源逐条标注",
    ],
    cta: "提交定制需求",
    requiresDomain: true,
  },
  {
    id: "deploy-service",
    name: "代部署",
    priceField: "priceDeploy",
    unit: "次",
    tagline: "远程协助，30 分钟站起来",
    audience: "适合不想碰命令行、当天要上线的客户",
    features: [
      "Docker 部署 + 数据库初始化",
      "品牌/备案/域名解析指导",
      "交付后 7 天答疑",
      "不含服务器与域名费用",
    ],
    cta: "预约代部署",
    requiresDomain: true,
  },
];

/** 按当前配置生成可售 SKU 列表（定制单定金 = 总额 50%）。 */
export function listPricingSkus(settings: NavSettings): PricingSku[] {
  return CATALOG.map(({ priceField, ...rest }) => {
    const price = settings[priceField];
    const deposit = rest.id === "custom-import" ? Math.round(price * 0.5) : null;
    return { ...rest, price, deposit };
  });
}

/** 下单校验用：只认目录里的 SKU，价格以服务端配置为准。 */
export function findPricingSku(settings: NavSettings, id: string): PricingSku | null {
  return listPricingSkus(settings).find((sku) => sku.id === id) ?? null;
}
