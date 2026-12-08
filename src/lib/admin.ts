import type { RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";
import type { SessionUser } from "./auth-shared";

/**
 * 后台管理员判定：只认数据库 `nav_user.is_admin='Y'`。
 * 不再看前端昵称、账号或环境变量白名单，避免「改个昵称就能进后台」。
 * 查询失败一律按非管理员处理（fail closed）。
 */
export async function isAdminUser(user: SessionUser | null): Promise<boolean> {
  if (!user?.id) return false;

  try {
    const pool = getDb();
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT `is_admin` FROM `nav_user` WHERE `id`=? AND `yn`=1 AND `status`=1 LIMIT 1",
      [user.id]
    );
    return rows[0]?.is_admin === "Y";
  } catch {
    return false;
  }
}
