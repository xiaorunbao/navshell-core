import { adminJson, requireAdminApi } from "@/lib/admin-guard";
import { listTaxonomy, saveTaxonomy, type TaxonomyKind } from "@/lib/admin-nav";

const KINDS: TaxonomyKind[] = ["categories", "blocks", "tags"];

function readKind(value: string): TaxonomyKind | null {
  return KINDS.includes(value as TaxonomyKind) ? (value as TaxonomyKind) : null;
}

/** 分类 / 区块 / 标签共用一组接口：`/api/admin/taxonomy/{kind}`。 */
export async function GET(request: Request, context: { params: Promise<{ kind: string }> }) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const kind = readKind((await context.params).kind);
  if (!kind) return adminJson({ ok: false, error: "未知类型" }, 400);
  const q = new URL(request.url).searchParams.get("q") ?? "";
  try {
    return adminJson({ ok: true, items: await listTaxonomy(kind, q) });
  } catch (error) {
    console.error("[admin/taxonomy] 查询失败：", error);
    return adminJson({ ok: false, error: "查询失败" }, 500);
  }
}

export async function POST(request: Request, context: { params: Promise<{ kind: string }> }) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const kind = readKind((await context.params).kind);
  if (!kind) return adminJson({ ok: false, error: "未知类型" }, 400);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return adminJson({ ok: false, error: "请求体不是合法 JSON" }, 400);
  }

  try {
    const result = await saveTaxonomy(kind, body.id ? String(body.id) : undefined, body);
    return adminJson(result, result.ok ? 200 : 400);
  } catch (error) {
    console.error("[admin/taxonomy] 写入失败：", error);
    return adminJson({ ok: false, error: "写入失败" }, 500);
  }
}
