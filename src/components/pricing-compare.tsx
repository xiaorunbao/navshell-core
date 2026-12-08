import type { PricingSku } from "@/lib/pricing";

/**
 * 四档对比表：价格卡片只能说明“多少钱”，说不清“差在哪”。
 * 行按客户真正会问的顺序排（数据量 → 更新 → 交付 → 支持 → 适合谁），不做功能堆砌。
 */
type CompareRow = {
  label: string;
  cell: Record<string, string>;
};

const ROWS: CompareRow[] = [
  {
    label: "数据条数",
    cell: {
      "data-standard": "508 条可售",
      "data-subscribe": "508 条 + 每季新增",
      "custom-import": "300 条起，按口径采",
      "deploy-service": "不含数据",
    },
  },
  {
    label: "季度更新",
    cell: {
      "data-standard": "含 1 次",
      "data-subscribe": "4 次 / 年",
      "custom-import": "按合同",
      "deploy-service": "—",
    },
  },
  {
    label: "交付方式",
    cell: {
      "data-standard": "下载链接（7 天有效）",
      "data-subscribe": "下载 + 迁移指导",
      "custom-import": "分批交付 + 1 次调整",
      "deploy-service": "远程 30 分钟",
    },
  },
  {
    label: "技术支持",
    cell: {
      "data-standard": "邮件答疑",
      "data-subscribe": "优先邮件",
      "custom-import": "1 对 1 对接",
      "deploy-service": "交付后 7 天",
    },
  },
  {
    label: "适合谁",
    cell: {
      "data-standard": "想一次上线，自己维护",
      "data-subscribe": "长期运营，跟着榜单更新",
      "custom-import": "垂直行业，字段特殊",
      "deploy-service": "不想碰命令行",
    },
  },
];

export function PricingCompare({ skus }: { skus: PricingSku[] }) {
  if (!skus.length) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="border-b border-border/70 px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">四档怎么选</h2>
        <p className="mt-1 text-xs text-muted-foreground">先看数据量与更新频率，再看交付方式；不确定就从 100 条样品开始。</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-xs">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground">
              <th className="w-28 px-4 py-2.5 text-left font-medium">对比项</th>
              {skus.map((sku) => (
                <th key={sku.id} className="px-4 py-2.5 text-left font-medium text-foreground">
                  {sku.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-t border-border/50">
                <td className="px-4 py-2.5 text-muted-foreground">{row.label}</td>
                {skus.map((sku) => (
                  <td key={sku.id} className="px-4 py-2.5 leading-5 text-foreground">
                    {row.cell[sku.id] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}