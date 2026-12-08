import { randomBytes } from "node:crypto";
import { getDb } from "./db";

/** 某用户的全部收藏站点 id（按收藏时间倒序）。 */
export async function listUserFavoriteIds(userId: string): Promise<string[]> {
  const [rows] = await getDb().execute(
    `SELECT \`siteId\` FROM \`nav_user_favorite\`
     WHERE \`userId\` = ? AND \`yn\` = 1
     ORDER BY \`createTime\` DESC, \`id\` DESC`,
    [userId]
  );
  return (rows as Array<{ siteId: string }>).map((row) => row.siteId);
}

/** 收藏 / 取消收藏；重复收藏保证幂等。 */
export async function setFavorite(userId: string, siteId: string, on: boolean) {
  if (on) {
    await getDb().execute(
      `INSERT INTO \`nav_user_favorite\` (
         \`id\`, \`userId\`, \`siteId\`, \`createTime\`, \`createBy\`, \`updateTime\`, \`updateBy\`, \`yn\`
       ) VALUES (?, ?, ?, NOW(), 'favorite', NOW(), 'favorite', 1)
       ON DUPLICATE KEY UPDATE \`yn\` = 1, \`updateTime\` = NOW(), \`updateBy\` = 'favorite'`,
      [`fav_${randomBytes(12).toString("hex")}`, userId, siteId]
    );
    return { favorited: true };
  }

  await getDb().execute(
    `UPDATE \`nav_user_favorite\`
     SET \`yn\` = 0, \`updateTime\` = NOW(), \`updateBy\` = 'favorite'
     WHERE \`userId\` = ? AND \`siteId\` = ? AND \`yn\` = 1`,
    [userId, siteId]
  );
  return { favorited: false };
}

/** 全站站点收藏计数（用于详情页「收藏 N」与榜单权重）。 */
export async function favoriteCounts(): Promise<Record<string, number>> {
  const [rows] = await getDb().execute(
    `SELECT \`siteId\`, COUNT(*) AS \`c\` FROM \`nav_user_favorite\`
     WHERE \`yn\` = 1
     GROUP BY \`siteId\``
  );
  const counts: Record<string, number> = {};
  for (const row of rows as Array<{ siteId: string; c: number }>) {
    counts[row.siteId] = Number(row.c) || 0;
  }
  return counts;
}

/** 单站点收藏数。 */
export async function countFavoritesOfSite(siteId: string): Promise<number> {
  const [rows] = await getDb().execute(
    `SELECT COUNT(*) AS \`c\` FROM \`nav_user_favorite\` WHERE \`siteId\` = ? AND \`yn\` = 1`,
    [siteId]
  );
  return Number((rows as Array<{ c: number }>)[0]?.c ?? 0);
}
