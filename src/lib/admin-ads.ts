import { revalidatePath } from "next/cache";
import type { RowDataPacket } from "mysql2";
import { invalidateSnapshot } from "@/lib/nav/cache";
import { getDb } from "@/lib/db";

/** 广告位投放位白名单：超范围值直接拒收，避免把广告投到不存在的位置。 */
export const AD_POSITIONS = ["home_top", "right_rail", "detail_side"] as const;
export type AdPosition = (typeof AD_POSITIONS)[number];

export type NavAdRow = RowDataPacket & {
  id: string;
  position: string;
  title: string;
  image: string | null;
  url: string | null;
  startAt: string | null;
  endAt: string | null;
  status: number;
  sort: number;
  createTime: string | null;
  updateTime: string | null;
};

/** 新建广告 id：ad_ + 时间戳36进制 + 4 位随机，与库内 varchar(32) 兼容。 */
function newAdId() {
  return `ad_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** 后台广告列表：含未投放 / 过期条目，但排除已软删（yn=0）；按位置 + 排序值排序。 */
export async function listAds(): Promise<NavAdRow[]> {
  const db = getDb();
  const rows = await db.query<NavAdRow[]>(
    "SELECT `id`,`position`,`title`,`image`,`url`,`startAt`,`endAt`,`status`,`sort`,`createTime`,`updateTime` FROM `nav_ad` WHERE `yn`=1 ORDER BY `position` ASC, `sort` ASC, `createTime` DESC"
  );
  return rows[0];
}

/** 写入校验：位置必须在白名单内，标题 / 链接必填。 */
function validateInput(input: {
  position?: unknown;
  title?: unknown;
  url?: unknown;
}): { ok: false; error: string } | { ok: true } {
  if (!AD_POSITIONS.includes(input.position as AdPosition)) {
    return { ok: false, error: `投放位必须是 ${AD_POSITIONS.join(" / ")} 之一` };
  }
  if (typeof input.title !== "string" || !input.title.trim()) {
    return { ok: false, error: "广告标题不能为空" };
  }
  if (typeof input.url !== "string" || !/^https?:\/\/.+/.test(input.url.trim())) {
    return { ok: false, error: "跳转链接必须是 http(s) 完整地址" };
  }
  return { ok: true };
}

/** datetime-local 字符串（"2026-01-01T08:00"）转库内 datetime（NULL 兜底）。 */
function normalizeTime(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return value.trim().replace("T", " ") + ":00";
}

export type AdUpsertInput = {
  id?: string;
  position?: string;
  title?: string;
  image?: string;
  url?: string;
  startAt?: string;
  endAt?: string;
  status?: number | string;
  sort?: number | string;
};

/** 新建 / 编辑广告：有 id 走更新，无 id 新建；返回给接口做 400 兜底的错误串。 */
export async function saveAd(input: AdUpsertInput): Promise<{ ok: boolean; error?: string; id?: string }> {
  const invalid = validateInput(input);
  if (!invalid.ok) return invalid;

  const db = getDb();
  const record = {
    position: String(input.position),
    title: String(input.title).trim().slice(0, 128),
    image: typeof input.image === "string" && input.image.trim() ? input.image.trim() : null,
    url: String(input.url).trim(),
    startAt: normalizeTime(input.startAt),
    endAt: normalizeTime(input.endAt),
    status: Number(input.status) === 0 ? 0 : 1,
    sort: Number(input.sort) || 0,
    updateTime: new Date(),
  };

  if (input.id) {
    const [result] = await db.execute(
      "UPDATE `nav_ad` SET `position`=?,`title`=?,`image`=?,`url`=?,`startAt`=?,`endAt`=?,`status`=?,`sort`=?,`updateTime`=? WHERE `id`=?",
      [record.position, record.title, record.image, record.url, record.startAt, record.endAt, record.status, record.sort, record.updateTime, input.id]
    );
    const updated = (result as { affectedRows: number }).affectedRows > 0;
    if (updated) {
      invalidateSnapshot();
      revalidatePath("/", "layout");
    }
    return updated ? { ok: true, id: input.id } : { ok: false, error: "广告不存在" };
  }

  const id = newAdId();
  await db.execute(
    "INSERT INTO `nav_ad` (`id`,`position`,`title`,`image`,`url`,`startAt`,`endAt`,`status`,`sort`,`createTime`,`updateTime`,`yn`) VALUES (?,?,?,?,?,?,?,?,?,?,?,1)",
    [id, record.position, record.title, record.image, record.url, record.startAt, record.endAt, record.status, record.sort, record.updateTime, record.updateTime]
  );
  invalidateSnapshot();
  revalidatePath("/", "layout");
  return { ok: true, id };
}

/** 软删除广告（yn=0），不物理清数据便于追溯。 */
export async function removeAd(id: string): Promise<boolean> {
  const db = getDb();
  const [result] = await db.execute(
    "UPDATE `nav_ad` SET `yn`=0, `updateTime`=? WHERE `id`=?",
    [new Date(), id]
  );
  const removed = (result as { affectedRows: number }).affectedRows > 0;
  if (removed) {
    invalidateSnapshot();
    revalidatePath("/", "layout");
  }
  return removed;
}
