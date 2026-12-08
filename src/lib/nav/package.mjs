/**
 * 数据包（G2）的纯函数：描述来源判定、可售筛选、样品抽样。
 * 导出脚本与单测共用一份规则，避免「导出说可售、导入又拦掉」两套口径。
 */

/** 描述比对前归一：去首尾、压缩空白、全角转半角空格、去句末标点差异。 */
export function normalizeDesc(text) {
  return String(text ?? "")
    .replace(/\u3000/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[。！!？?；;，,]+$/g, "");
}

/**
 * 判定描述来源：与源站原描述一致 → public（只可样品）；否则视为已改写 → rewrite。
 * 拿不到源站描述时保守按 public 处理，宁可少卖也不误标版权。
 */
export function classifyDescBy(dbDesc, sourceDesc) {
  const own = normalizeDesc(dbDesc);
  const source = normalizeDesc(sourceDesc);
  if (!own) return "public";
  if (!source) return "public";
  return own === source ? "public" : "rewrite";
}

/** 可售条件：风险 clean/low、描述已改写且长度够、条目有合法 URL。 */
export function isSaleEligible(link) {
  const risk = String(link.riskLevel ?? "clean");
  const desc = String(link.desc ?? "").trim();
  return (
    (risk === "clean" || risk === "low") &&
    link.descBy !== "public" &&
    desc.length >= 40 &&
    /^https?:\/\//i.test(String(link.url ?? ""))
  );
}

/**
 * 抽样 100 条：先取 10 条高价值（isHot > views > likes），其余按 urlKey 稳定排序补齐。
 * 同一份数据每次抽同一批，客户和销售看到的是同一份样品。
 */
export function selectSample(links, size = 100, top = 10) {
  const eligible = [...links].filter(isSaleEligible);
  const hot = eligible
    .slice()
    .sort(
      (a, b) =>
        (b.isHot ?? 0) - (a.isHot ?? 0) ||
        (b.views ?? 0) - (a.views ?? 0) ||
        (b.likes ?? 0) - (a.likes ?? 0) ||
        String(a.urlKey).localeCompare(String(b.urlKey))
    )
    .slice(0, Math.min(top, size));
  const rest = eligible
    .filter((link) => !hot.includes(link))
    .sort((a, b) => String(a.urlKey).localeCompare(String(b.urlKey)))
    .slice(0, Math.max(0, size - hot.length));
  return [...hot, ...rest];
}

/** 包内相对图标路径 → 站点 icon 路径（导入时复制到 public/icons）。 */
export function iconPublicPath(icon) {
  const name = String(icon ?? "").split("/").pop();
  return name ? `/icons/${name}` : "";
}
