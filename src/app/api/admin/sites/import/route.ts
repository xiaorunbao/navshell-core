import { adminJson, requireAdminApi } from "@/lib/admin-guard";
import { importSitesCsv } from "@/lib/admin-nav";

/** CSV 导入：前端把文件内容读成文本后 POST 过来，避免服务端再处理 multipart。 */
export async function POST(request: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  let csv = "";
  try {
    const body = (await request.json()) as { csv?: string };
    csv = String(body.csv ?? "");
  } catch {
    return adminJson({ ok: false, error: "请求体不是合法 JSON" }, 400);
  }

  if (!csv.trim()) return adminJson({ ok: false, error: "CSV 内容为空" }, 400);

  try {
    const result = await importSitesCsv(csv);
    return adminJson({ ok: true, ...result }, result.errors.length ? 207 : 200);
  } catch (error) {
    console.error("[admin/sites/import] 导入失败：", error);
    return adminJson({ ok: false, error: "导入失败" }, 500);
  }
}
