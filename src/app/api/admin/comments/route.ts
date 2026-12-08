import { adminJson, requireAdminApi } from "@/lib/admin-guard";
import {
  countCommentsByStatus,
  listAllComments,
  removeComment,
  setCommentStatus,
} from "@/lib/comments";

/** 后台评论列表：全量平铺（最新在前）+ 可见/隐藏计数，供 /admin/comments 渲染。 */
export async function GET() {
  const { response, user } = await requireAdminApi();
  if (response) return response;

  try {
    const [items, counts] = await Promise.all([listAllComments(200), countCommentsByStatus()]);
    return adminJson({ ok: true, items, counts, admin: user?.name ?? "admin" });
  } catch (error) {
    console.error("[admin/comments] 列表查询失败：", error);
    return adminJson({ ok: false, error: "查询失败" }, 500);
  }
}

/**
 * 评论写操作，用 action 区分：
 * - hide：隐藏（status=0，前台立即可不见）
 * - show：恢复展示（status=1）
 * - delete：软删（yn=0，列表不再出现）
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

  const id = String(body.id ?? "");
  if (!id) return adminJson({ ok: false, error: "缺少 id" }, 400);
  const operator = String(body.operator ?? "admin");

  try {
    switch (String(body.action ?? "")) {
      case "hide": {
        const ok = await setCommentStatus(id, 0, operator);
        return ok ? adminJson({ ok: true }) : adminJson({ ok: false, error: "评论不存在" }, 404);
      }
      case "show": {
        const ok = await setCommentStatus(id, 1, operator);
        return ok ? adminJson({ ok: true }) : adminJson({ ok: false, error: "评论不存在" }, 404);
      }
      case "delete": {
        const ok = await removeComment(id, operator);
        return ok ? adminJson({ ok: true }) : adminJson({ ok: false, error: "评论不存在" }, 404);
      }
      default:
        return adminJson({ ok: false, error: "未知 action" }, 400);
    }
  } catch (error) {
    console.error("[admin/comments] 写操作失败：", error);
    return adminJson({ ok: false, error: "写操作失败" }, 500);
  }
}
