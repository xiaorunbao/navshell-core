import { adminJson, requireAdminApi } from "@/lib/admin-guard";
import {
  listAdminSites,
  removeSite,
  saveSite,
  setSiteStatus,
} from "@/lib/admin-nav";
import { logger } from "@/lib/logger";

/** 站点列表：`?q=&page=&size=`，返回分页数据供后台表格渲染。 */
export async function GET(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const params = new URL(request.url).searchParams;
  try {
    const data = await listAdminSites({
      q: params.get("q") ?? "",
      page: Number(params.get("page") ?? 0),
      size: Number(params.get("size") ?? 20),
    });
    return adminJson({ ok: true, ...data });
  } catch (error) {
    logger.error("admin.sites.list.failed", error);
    return adminJson({ ok: false, error: "查询失败" }, 500);
  }
}

/**
 * 站点写操作，用 action 区分：
 * - save：新建 / 更新（按 id 判断）
 * - status：上下架
 * - delete：软删
 */
export async function POST(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return adminJson({ ok: false, error: "请求体不是合法 JSON" }, 400);
  }

  const action = String(body.action ?? "save");
  try {
    if (action === "save") {
      const result = await saveSite({
        id: body.id ? String(body.id) : undefined,
        slug: String(body.slug ?? ""),
        name: String(body.name ?? ""),
        url: String(body.url ?? ""),
        description: String(body.description ?? ""),
        status: Number(body.status ?? 1),
        sort: Number(body.sort ?? 0),
        isHot: Number(body.isHot ?? 0),
      });
      return adminJson(result, result.ok ? 200 : 400);
    }
    if (action === "status") {
      if (!body.id) return adminJson({ ok: false, error: "缺少 id" }, 400);
      await setSiteStatus(String(body.id), Number(body.status ?? 1));
      return adminJson({ ok: true });
    }
    if (action === "delete") {
      if (!body.id) return adminJson({ ok: false, error: "缺少 id" }, 400);
      await removeSite(String(body.id));
      return adminJson({ ok: true });
    }
    return adminJson({ ok: false, error: "未知 action" }, 400);
  } catch (error) {
    logger.error("admin.sites.write.failed", error);
    return adminJson({ ok: false, error: "写操作失败" }, 500);
  }
}
