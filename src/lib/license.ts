/**
 * License 授权校验（T3-5 占位实现）：
 * - `license.domain` 为空 → 未启用授权，放行（自部署 / 开发环境默认态）；
 * - 非空 → 只允许精确匹配或其子域访问，其余 host 渲染授权拦截页。
 * 真正的 License（签名校验、到期时间）留待商用化时接入，这里先把域名白名单的骨架立起来。
 */

export type LicenseStatus = {
  blocked: boolean;
  /** 授权绑定的域名（blocked 时用于提示） */
  domain: string;
};

/** 校验当前访问 host 是否在授权域名内。host 形如 "nav.example.com:8080"，先剥端口再比。 */
export function checkLicense(host: string | null, licenseDomain: string): LicenseStatus {
  const domain = licenseDomain.trim().toLowerCase();
  if (!domain) return { blocked: false, domain: "" };

  const hostname = (host ?? "").split(":")[0]?.trim().toLowerCase();
  if (!hostname) return { blocked: true, domain };

  const isApex = hostname === domain;
  const isSub = hostname.endsWith(`.${domain}`);
  return { blocked: !(isApex || isSub), domain };
}

/** 引导状态：middleware 每次请求从这里拿 setup / license 判定所需的两个键。 */
export type BootstrapState = {
  setupDone?: boolean;
  licenseDomain?: string;
};

/**
 * 授权域名格式校验：只接受裸域名（可含子域），拒绝协议、端口、路径与通配符。
 * 配错一个字符就可能把客户整站锁死，所以写入前先拒绝明显错误的输入。
 */
export function isValidLicenseDomain(input: string): boolean {
  const domain = input.trim().toLowerCase();
  if (!domain) return true; // 空串 = 开源版放行
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(domain);
}
