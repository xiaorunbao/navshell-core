import { adminJson, requireAdminApi } from "@/lib/admin-guard";
import { listAds, removeAd, saveAd } from "@/lib/admin-ads";

/** 广告列表：全量（含停投/过期），后台一次拉齐。 */
export async function GET() {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const ads = await listAds();
    return adminJson({ ok: true, ads });
  } catch (error) {
    console.error("[admin/ads] 读取失败：", error);
    return adminJson({ ok: false, error: "读取失败" }, 500);
  }
}

/** 新建 / 编辑广告：body 即表单字段，校验失败返回 400。 */
export async function POST(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return adminJson({ ok: false, error: "请求体不是合法 JSON" }, 400);
  }

  try {
    const result = await saveAd(body);
    return adminJson(result, result.ok ? 200 : 400);
  } catch (error) {
    console.error("[admin/ads] 保存失败：", error);
    return adminJson({ ok: false, error: "保存失败" }, 500);
  }
}

/** 删除广告（软删）：query 参数传 id。 */
export async function DELETE(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return adminJson({ ok: false, error: "缺少 id 参数" }, 400);

  try {
    const removed = await removeAd(id);
    return adminJson({ ok: removed }, removed ? 200 : 404);
  } catch (error) {
    console.error("[admin/ads] 删除失败：", error);
    return adminJson({ ok: false, error: "删除失败" }, 500);
  }
}
