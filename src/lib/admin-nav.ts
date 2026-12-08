import { randomBytes } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import type { RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";
import { invalidateSnapshot } from "@/lib/nav/cache";
import { hostOf, normalizeUrl, urlKeyOf } from "@/lib/nav/url";

/** 写操作后的统一失效：进程内壳缓存 + Next 数据缓存 + 页面 ISR（布局级）。 */
export function invalidateNavCaches() {
  invalidateSnapshot();
  revalidateTag("nav-site", "max");
  // 首页/区块页是 300s ISR，只清数据缓存不够；布局级 revalidate 让 60 秒验收成立
  revalidatePath("/", "layout");
}

function newId(prefix: string) {
  return `${prefix}_${randomBytes(8).toString("hex").slice(0, 16)}`;
}

async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await getDb().query<RowDataPacket[]>(sql, params);
  return rows as T[];
}

/** 管理端站点列表：分页 + 关键词（名称/slug/域名），只取列表需要的字段。 */
export async function listAdminSites(options: { q?: string; page?: number; size?: number }) {
  const size = Math.min(Math.max(options.size ?? 20, 1), 100);
  const page = Math.max(options.page ?? 0, 0);
  const q = (options.q ?? "").trim();
  const where = q ? "AND (`name` LIKE ? OR `slug` LIKE ? OR `url` LIKE ?)" : "";
  const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
  const rows = await query(
    `SELECT \`id\`,\`slug\`,\`name\`,\`url\`,\`description\`,\`status\`,\`sort\`,\`isHot\`,\`views\`,\`likes\`
       FROM \`nav_site\` WHERE \`yn\`=1 ${where}
      ORDER BY \`updateTime\` DESC, \`id\` DESC
      LIMIT ? OFFSET ?`,
    [...params, size, page * size]
  );
  const count = await query(
    `SELECT COUNT(*) AS \`total\` FROM \`nav_site\` WHERE \`yn\`=1 ${where}`,
    params
  );
  return {
    items: rows as Array<Record<string, unknown>>,
    total: Number(count[0]?.total ?? 0),
    page,
    size,
  };
}

type SiteInput = {
  id?: string;
  slug?: string;
  name?: string;
  url?: string;
  description?: string;
  status?: number;
  sort?: number;
  isHot?: number;
};

/**
 * 新建 / 更新站点。校验项与导入器一致：slug 合法、name/url 必填、urlKey 不能与别的站点冲突。
 * 返回 {ok,error} 而不是抛异常，管理端好逐条展示失败原因。
 */
export async function saveSite(
  input: SiteInput,
  options: { invalidate?: boolean } = {}
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const name = (input.name ?? "").trim().slice(0, 128);
  const rawUrl = (input.url ?? "").trim();
  const slug = (input.slug ?? "").trim().slice(0, 64);
  const normalized = normalizeUrl(rawUrl);
  if (!name) return { ok: false, error: "名称不能为空" };
  if (!normalized) return { ok: false, error: "地址必须是合法的 http/https URL" };
  if (!slug) return { ok: false, error: "slug 不能为空（用于详情页地址）" };
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug)) {
    return { ok: false, error: "slug 只能是 a-z / 0-9 / 连字符，且以字母或数字开头" };
  }

  const urlKey = urlKeyOf(normalized);
  const host = hostOf(normalized);
  const status = input.status === 0 ? 0 : 1;
  const sort = Number.isFinite(input.sort) ? Number(input.sort) : 0;
  const isHot = input.isHot ? 1 : 0;

  // urlKey / slug 都是唯一键，先查冲突，避免把 500 抛给前端
  const conflict = await query(
    `SELECT \`id\`,\`slug\`,\`urlKey\` FROM \`nav_site\`
      WHERE \`yn\`=1 AND (\`slug\`=? OR \`urlKey\`=?) AND \`id\`<>? LIMIT 1`,
    [slug, urlKey, input.id ?? ""]
  );
  if ((conflict as unknown[]).length) {
    return { ok: false, error: "slug 或站点地址已被其他站点占用" };
  }

  const now = new Date();
  if (input.id) {
    await getDb().query(
      `UPDATE \`nav_site\` SET \`name\`=?,\`slug\`=?,\`url\`=?,\`urlKey\`=?,\`host\`=?,
         \`description\`=?,\`status\`=?,\`sort\`=?,\`isHot\`=?,\`updateTime\`=?,\`updateBy\`='admin'
       WHERE \`id\`=? AND \`yn\`=1`,
      [name, slug, normalized, urlKey, host, (input.description ?? "").slice(0, 2000), status, sort, isHot, now, input.id]
    );
    if (options.invalidate !== false) invalidateNavCaches();
    return { ok: true, id: input.id };
  }

  const id = newId("site");
  await getDb().query(
    `INSERT INTO \`nav_site\` (\`id\`,\`slug\`,\`name\`,\`url\`,\`urlKey\`,\`host\`,\`description\`,
       \`status\`,\`sort\`,\`isHot\`,\`createTime\`,\`createBy\`,\`updateTime\`,\`updateBy\`,\`yn\`)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,'admin',?,'admin',1)`,
    [id, slug, name, normalized, urlKey, host, (input.description ?? "").slice(0, 2000), status, sort, isHot, now, now]
  );
  if (options.invalidate !== false) invalidateNavCaches();
  return { ok: true, id };
}

/** 上下架 / 删除（软删）：只改状态位，不动关联关系。 */
export async function setSiteStatus(id: string, status: number) {
  await getDb().query(
    "UPDATE `nav_site` SET `status`=?,`updateTime`=? WHERE `id`=? AND `yn`=1",
    [status === 0 ? 0 : 1, new Date(), id]
  );
  invalidateNavCaches();
}

export async function removeSite(id: string) {
  await getDb().query("UPDATE `nav_site` SET `yn`=0,`updateTime`=? WHERE `id`=?", [new Date(), id]);
  invalidateNavCaches();
}

/** 分类 / 区块 / 标签的统一列表 + 字段更新（三张表字段少，够用即可）。 */
const TAXONOMY = {
  categories: {
    table: "nav_category",
    columns: ["name", "slug", "sort", "yn"] as const,
    select: "`id`,`name`,`slug`,`sort`,`yn`",
    extra: "ORDER BY `level` ASC, `sort` ASC, `id` ASC LIMIT 200",
    hasTime: true,
  },
  blocks: {
    table: "nav_block",
    columns: ["title", "blockKey", "surface", "layout", "limit", "status", "sort"] as const,
    select: "`id`,`title`,`blockKey`,`surface`,`layout`,`limit`,`status`,`sort`",
    extra: "ORDER BY `surface` ASC, `sort` ASC LIMIT 200",
    hasTime: true,
  },
  tags: {
    table: "nav_tag",
    columns: ["name", "slug", "sort", "yn"] as const,
    select: "`id`,`name`,`slug`,`sort`,`yn`",
    extra: "ORDER BY `siteCount` DESC, `name` ASC LIMIT 200",
    hasTime: false,
  },
} as const;

export type TaxonomyKind = keyof typeof TAXONOMY;

/** 新建行的必填列：缺了直接返回可读错误，避免把数据库非空约束变成 500。 */
const REQUIRED_FIELDS: Record<TaxonomyKind, string[]> = {
  categories: ["name", "slug"],
  blocks: ["title", "blockKey"],
  tags: ["name", "slug"],
};

export async function listTaxonomy(kind: TaxonomyKind, keyword = "") {
  const def = TAXONOMY[kind];
  const q = keyword.trim();
  const where = q
    ? kind === "blocks"
      ? "WHERE (`title` LIKE ? OR `blockKey` LIKE ?)"
      : "WHERE `name` LIKE ?"
    : "";
  const params = q ? (kind === "blocks" ? [`%${q}%`, `%${q}%`] : [`%${q}%`]) : [];
  const rows = await query(
    `SELECT ${def.select} FROM \`${def.table}\` ${where} ${def.extra}`,
    params
  );
  return rows as Array<Record<string, unknown>>;
}

/** 只允许白名单字段落库；未知字段直接忽略，避免管理端被当成通用 SQL 写入口。 */
export async function saveTaxonomy(
  kind: TaxonomyKind,
  id: string | undefined,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const def = TAXONOMY[kind];
  const fields = def.columns.filter((column) => patch[column] !== undefined);
  if (!fields.length) return { ok: false, error: "没有可更新的字段" };

  // 必填列校验：编辑时只校验本次提交的列，新建时全部必填
  for (const field of REQUIRED_FIELDS[kind]) {
    const present = patch[field] !== undefined;
    if (!present && id) continue;
    if (!String(patch[field] ?? "").trim()) {
      return { ok: false, error: `${field} 不能为空` };
    }
  }
  const now = new Date();
  const hasTime = "hasTime" in def && def.hasTime;
  if (id) {
    const sets = fields.map((f) => `\`${f}\`=?`);
    const values = fields.map((field) => patch[field]);
    if (hasTime) {
      sets.push("`updateTime`=?");
      values.push(now);
    }
    await getDb().query(
      `UPDATE \`${def.table}\` SET ${sets.join(",")} WHERE \`id\`=?`,
      [...values, id]
    );
    invalidateNavCaches();
    return { ok: true, id };
  }
  const newRowId = newId(kind === "categories" ? "cat" : kind === "blocks" ? "blk" : "tag");
  const values = fields.map((field) => patch[field]);
  const extraColumns = hasTime ? ",`createTime`,`updateTime`" : "";
  const extraValues = hasTime ? ",?,?" : "";
  await getDb().query(
    `INSERT INTO \`${def.table}\` (\`id\`,${fields.map((f) => `\`${f}\``).join(",")}${extraColumns})
     VALUES (?,${fields.map(() => "?").join(",")}${extraValues})`,
    hasTime ? [newRowId, ...values, now, now] : [newRowId, ...values]
  );
  invalidateNavCaches();
  return { ok: true, id: newRowId };
}

/** CSV 列头与导入器口径一致：slug,name,url,description,tags,status,sort,isHot。 */
export const CSV_HEADER = ["slug", "name", "url", "description", "tags", "status", "sort", "isHot"];

function csvCell(value: unknown) {
  const text = String(value ?? "");
  // CSV 公式注入：站点名/描述来自公开投稿，Excel 打开导出文件时
  // 以 = + - @ 开头的单元格会被当成公式执行。只处理字符串字段，数值列保持原样。
  const guarded =
    typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export async function exportSitesCsv(): Promise<string> {
  const rows = await query(
    `SELECT s.\`slug\`,s.\`name\`,s.\`url\`,s.\`description\`,s.\`status\`,s.\`sort\`,s.\`isHot\`,
            GROUP_CONCAT(DISTINCT t.\`name\` ORDER BY t.\`name\` SEPARATOR '|') AS \`tags\`
       FROM \`nav_site\` s
       LEFT JOIN \`nav_site_tag\` st ON st.\`siteId\`=s.\`id\` AND st.\`yn\`=1
       LEFT JOIN \`nav_tag\` t ON t.\`id\`=st.\`tagId\` AND t.\`yn\`=1
      WHERE s.\`yn\`=1
      GROUP BY s.\`id\`
      ORDER BY s.\`sort\` ASC, s.\`id\` ASC`
  );
  const lines = [CSV_HEADER.join(",")];
  for (const row of rows as Array<Record<string, unknown>>) {
    lines.push(
      CSV_HEADER.map((key) => csvCell(row[key] === null ? "" : row[key])).join(",")
    );
  }
  return lines.join("\n");
}

/** 极简 CSV 解析：支持双引号包裹与 "" 转义，够覆盖 Excel 导出的常见形态。 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows.filter((item) => item.some((v) => v.trim()));
}

/**
 * CSV 导入：按 slug 命中则更新，未命中则新建；逐行收集失败原因，不因为一行坏数据整批回滚。
 * tags 列用 `|` 分隔，导入时只补齐缺失关联，不删原有标签。
 */
export async function importSitesCsv(csv: string) {
  const rows = parseCsv(csv);
  if (!rows.length) return { inserted: 0, updated: 0, skipped: 0, errors: ["CSV 为空"] };
  // Excel 导出的 UTF-8 CSV 带 BOM，直接取表头会变成 "\uFEFFslug"；这里统一剥掉
  const header = rows[0].map((cell) => cell.replace(/^\uFEFF/, "").trim());
  const missing = ["slug", "name", "url"].filter((key) => !header.includes(key));
  if (missing.length) {
    return { inserted: 0, updated: 0, skipped: 0, errors: [`缺少列：${missing.join("、")}`] };
  }

  const existingRows = await query(
    "SELECT `id`,`slug` FROM `nav_site` WHERE `yn`=1"
  );
  const bySlug = new Map(
    (existingRows as { id: string; slug: string }[]).map((row) => [row.slug, row.id])
  );
  // 标签表一次性载入，避免每行站点都全表查一遍标签
  const tagCache = await loadTagMap();

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const cells = rows[i];
    // 手工编辑常把行尾空列省掉，这里补空串，不因为少一列整行丢掉
    while (cells.length < header.length) cells.push("");
    if (cells.length > header.length) {
      errors.push(`第 ${i + 1} 行列数 ${cells.length} 多于表头 ${header.length}`);
      continue;
    }
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = cells[index].trim();
    });
    const id = bySlug.get(record.slug);
    const result = await saveSite(
      {
        id,
        slug: record.slug,
        name: record.name,
        url: record.url,
        description: record.description ?? "",
        // 空状态按“上架”处理，避免导出一列没填就把整批站点下架
        status: record.status ? Number(record.status) : 1,
        sort: Number(record.sort ?? 0),
        isHot: Number(record.isHot ?? 0),
      },
      // 批量导入不逐行刷缓存，循环结束后统一失效一次
      { invalidate: false }
    );
    if (!result.ok) {
      errors.push(`第 ${i + 1} 行（${record.slug || "无 slug"}）：${result.error}`);
      continue;
    }
    if (id) updated += 1;
    else {
      inserted += 1;
      bySlug.set(record.slug, result.id!);
    }

    const tags = (record.tags ?? "").split("|").map((tag) => tag.trim()).filter(Boolean);
    if (tags.length && result.id) await attachTags(result.id, tags, tagCache);
    if (!tags.length) skipped += 0;
  }

  // 整批写完后只失效一次，避免 874 行导入触发 874 次 revalidatePath
  if (inserted || updated) {
    await syncTagCounts(); // 导入补了标签关联，派生计数要跟着对齐
    invalidateNavCaches();
  }
  return { inserted, updated, skipped, errors };
}

/**
 * 导入后按关联表重算标签站点数。
 * 导入只补关联、不删关联，历史数据的 siteCount 也可能早已漂移；
 * 一次 GROUP BY 重算比逐行 +1 更稳，导出/体检的计数口径也能立刻对齐。
 */
async function syncTagCounts() {
  await getDb().query(`
    UPDATE \`nav_tag\` t
    LEFT JOIN (
      SELECT \`tagId\`, COUNT(DISTINCT \`siteId\`) AS n
      FROM \`nav_site_tag\` WHERE \`yn\`=1 GROUP BY \`tagId\`
    ) x ON x.\`tagId\` = t.\`id\`
    SET t.\`siteCount\` = COALESCE(x.n, 0)
  `);
}

/** 标签名称 → id 映射（导入时复用，避免 N 次全表查询）。 */
async function loadTagMap() {
  const rows = await query("SELECT `id`,`name` FROM `nav_tag` WHERE `yn`=1");
  return new Map((rows as { id: string; name: string }[]).map((row) => [row.name, row.id]));
}

/** 标签补齐：按名称复用已有标签，没有就建一个；已关联的不重复写。 */
async function attachTags(siteId: string, tags: string[], cache?: Map<string, string>) {
  const byName = cache ?? await loadTagMap();
  for (const name of tags) {
    let tagId = byName.get(name);
    if (!tagId) {
      tagId = newId("tag");
      const slug = `tag-${randomBytes(4).toString("hex")}`;
      await getDb().query(
        "INSERT INTO `nav_tag` (`id`,`name`,`slug`,`kind`,`sort`,`yn`) VALUES (?,?,?,'keyword',0,1)",
        [tagId, name.slice(0, 64), slug]
      );
      byName.set(name, tagId);
    }
    const linked = await query(
      "SELECT `id` FROM `nav_site_tag` WHERE `siteId`=? AND `tagId`=? AND `yn`=1 LIMIT 1",
      [siteId, tagId]
    );
    if (!(linked as unknown[]).length) {
      await getDb().query(
        "INSERT INTO `nav_site_tag` (`id`,`siteId`,`tagId`,`sort`,`yn`) VALUES (?,?,?,0,1)",
        [newId("st"), siteId, tagId]
      );
    }
  }
}
