/**
 * 配置的「公共形状」：服务端读库、客户端 Provider 共用同一份类型与默认值，
 * 避免品牌文案在 server / client 两处各写一套（换品牌时漏改一处就露馅）。
 */

export type NavSettings = {
  /** 品牌名：标题后缀 / 页脚 / 关于页 */
  brandName: string;
  /** 大写展示形式：登录页标签 */
  brandUpper: string;
  /** 首页 <title> */
  brandTitle: string;
  /** 站点的完整根地址，未配置时由调用方回落到 APP_URL */
  siteUrl: string;
  /** 品牌简介：首页 description 与关于页正文 */
  brandDescription: string;
  /** 页脚署名文案（如 Powered by NavShell）；留空则不展示 */
  brandCredit: string;
  /** 浅色字标 */
  logo: string;
  /** 深色反白字标 */
  logoDark: string;
  /** 主题主色（十六进制） */
  themePrimary: string;
  /** 备案号，空串表示不渲染 */
  icp: string;
  /** 备案号外链 */
  icpLink: string;
  paymentEnabled: boolean;
  paymentAmount: number;
  /** 收款方说明（微信号/支付宝账号/户名），展示在投稿待支付卡片 */
  paymentPayee: string;
  /** 收款码图片地址（http(s) 或站内路径），非空时在卡片里直接展示 */
  paymentQr: string;
  /** 初始化向导是否已完成（T3-5） */
  setupDone: boolean;
  /** 授权域名（T3-5 占位） */
  licenseDomain: string;
  /** 四档 SKU 价格（元）：标准包 / 年度订阅 / 定制采集 / 代部署 */
  priceStandard: number;
  priceSubscribe: number;
  priceCustom: number;
  priceDeploy: number;
};

/** 配置键 → 默认值。默认值与 sql/011_nav_setting.sql 的种子保持一致。 */
export const SETTINGS_DEFAULTS: Record<keyof NavSettings, string> = {
  brandName: "NavShell",
  brandUpper: "NAVSHELL",
  brandTitle: "NavShell · 开箱即用的导航站",
  brandDescription:
    "一个开箱即用的导航站：自带后台、投稿与评论审核、配置化贴牌与一键部署，数据包可选。",
  brandCredit: "Powered by NavShell",
  siteUrl: "",
  logo: "",
  logoDark: "",
  themePrimary: "#f1404b",
  icp: "",
  icpLink: "https://beian.miit.gov.cn/",
  paymentEnabled: "false",
  paymentAmount: "199",
  paymentPayee: "",
  paymentQr: "",
  setupDone: "0",
  licenseDomain: "",
  priceStandard: "299",
  priceSubscribe: "499",
  priceCustom: "999",
  priceDeploy: "199",
};

/** 库里的 keyName → NavSettings 字段。未登记的键直接忽略，防止脏配置影响渲染。 */
export const SETTING_KEYS: Record<string, keyof NavSettings> = {
  "brand.name": "brandName",
  "brand.upper": "brandUpper",
  "brand.title": "brandTitle",
  "brand.description": "brandDescription",
  "brand.credit": "brandCredit",
  "brand.logo": "logo",
  "brand.logoDark": "logoDark",
  "theme.primary": "themePrimary",
  "site.url": "siteUrl",
  "site.icp": "icp",
  "site.icpLink": "icpLink",
  "payment.enabled": "paymentEnabled",
  "payment.amount": "paymentAmount",
  "payment.payee": "paymentPayee",
  "payment.qr": "paymentQr",
  "setup.done": "setupDone",
  "license.domain": "licenseDomain",
  "pricing.sku.standard": "priceStandard",
  "pricing.sku.subscribe": "priceSubscribe",
  "pricing.sku.custom": "priceCustom",
  "pricing.sku.deploy": "priceDeploy",
};

/** 把库里的 key/value 行合并成强类型对象；空值不覆盖默认（部署时漏填项不至于把标题清空）。 */
export function resolveSettings(rows: { keyName: string; value: string | null }[]): NavSettings {
  const raw: Record<string, string> = { ...SETTINGS_DEFAULTS };
  for (const row of rows) {
    const field = SETTING_KEYS[row.keyName];
    if (!field) continue;
    const value = (row.value ?? "").trim();
    // setup.done / payment.enabled 允许 false/0 这类「假值」，不能按空串跳过
    // brand.credit / icp / siteUrl / licenseDomain 允许空串（空串表示"不展示/未配置"）
    if (
      !value &&
      field !== "icp" &&
      field !== "siteUrl" &&
      field !== "licenseDomain" &&
      field !== "brandCredit" &&
      field !== "paymentPayee" &&
      field !== "paymentQr"
    )
      continue;
    raw[field] = value;
  }
  return {
    brandName: raw.brandName,
    brandUpper: raw.brandUpper,
    brandTitle: raw.brandTitle,
    siteUrl: raw.siteUrl,
    brandDescription: raw.brandDescription,
    brandCredit: raw.brandCredit,
    logo: raw.logo,
    logoDark: raw.logoDark,
    themePrimary: raw.themePrimary,
    icp: raw.icp,
    icpLink: raw.icpLink,
    paymentEnabled: raw.paymentEnabled === "true" || raw.paymentEnabled === "1",
    paymentAmount: Number(raw.paymentAmount) || 199,
    paymentPayee: raw.paymentPayee,
    paymentQr: raw.paymentQr,
    setupDone: raw.setupDone === "1" || raw.setupDone === "true",
    licenseDomain: raw.licenseDomain,
    priceStandard: positive(raw.priceStandard, 299),
    priceSubscribe: positive(raw.priceSubscribe, 499),
    priceCustom: positive(raw.priceCustom, 999),
    priceDeploy: positive(raw.priceDeploy, 199),
  };
}

/** 价格解析：非正数/乱码回落到默认值，避免把 0 元挂到页面上。 */
function positive(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** 品牌标题后缀：`登录 · rainbow-nav`。 */
export function withBrandName(page: string, settings: NavSettings): string {
  return `${page} · ${settings.brandName}`;
}

/** 十六进制主色 → 深色（压暗约 12%）与 10% 透明色，供 --brand-deep / --brand-soft 使用。 */
export function brandColorVars(hex: string): Record<string, string> {
  const safe = /^#([0-9a-f]{6})$/i.test(hex) ? hex : SETTINGS_DEFAULTS.themePrimary;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(safe.slice(i, i + 2), 16));
  const deep = `#${[r, g, b].map((v) => Math.max(0, Math.round(v * 0.88)).toString(16).padStart(2, "0")).join("")}`;
  return {
    "--brand": safe,
    "--brand-deep": deep,
    "--brand-soft": `rgba(${r}, ${g}, ${b}, 0.1)`,
    "--primary": safe,
    "--ring": `rgba(${r}, ${g}, ${b}, 0.42)`,
  };
}
