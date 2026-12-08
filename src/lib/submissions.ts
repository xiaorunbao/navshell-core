import { randomBytes } from "node:crypto";
import { getDb } from "./db";

/**
 * 投稿状态机（T1-5，B2 人工收款闭环）
 *
 *   pending_payment ──(后台标记已付)──▶ pending_review ──(审核通过)──▶ live ──(到期/手动下架)──▶ expired
 *            │                              │                        ▲
 *            └──────────(驳回)──────────────┴────(驳回)──────────────┘
 *                                                                  └──(一键延期)──▶ live
 *
 * 关键约束：live 只能从 pending_review 进入，而 pending_review 只能由「已支付 / 无需付费」抵达，
 * 所以不存在「跳过付款直接上线」的路径；每次流转都往 statusHistory 追加审计记录。
 */
export type SubmissionStatus =
  | "pending_payment"
  | "pending_review"
  | "live"
  | "expired"
  | "rejected";

export type PaymentStatus = "not_required" | "unpaid" | "paid" | "refunded";

/** 收录有效期（天）：到期前 30 天进入「即将到期」列表，可一键延期。 */
export const LISTING_DAYS = 30;
/** 后台「临期」列表的预警窗口。 */
export const EXPIRING_WINDOW_DAYS = 30;

export type SubmissionHistoryEntry = {
  from: SubmissionStatus | null;
  to: SubmissionStatus;
  by: string;
  note?: string | null;
  at: string;
};

export type SubmissionRecord = {
  id: string;
  userId: string | null;
  name: string;
  url: string;
  category: string | null;
  description: string | null;
  contact: string | null;
  status: SubmissionStatus;
  paymentStatus: PaymentStatus;
  paymentAmount: number | null;
  paymentOrderNo: string | null;
  paidTime: string | null;
  approveTime: string | null;
  approveBy: string | null;
  rejectReason: string | null;
  expireAt: string | null;
  createTime: string | null;
  statusHistory: SubmissionHistoryEntry[];
};

export type CreateSubmissionInput = {
  name: string;
  url: string;
  category?: string | null;
  description?: string | null;
  contact?: string | null;
  /** 登录用户的 id（nav_user.id）；游客投稿为 null，「我的投稿」按它查，不再按 contact 串。 */
  userId?: string | null;
};

type SubmissionRow = Omit<SubmissionRecord, "paymentAmount" | "statusHistory" | "status"> & {
  status: string;
  paymentAmount: string | number | null;
  statusHistory: unknown;
};

function normalizeTime(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** 旧库可能还留着 pending / approved，读出来统一折成新状态名，避免 UI 出现未知状态。 */
function normalizeStatus(raw: string): SubmissionStatus {
  if (raw === "pending") return "pending_review";
  if (raw === "approved") return "live";
  return raw as SubmissionStatus;
}

function parseHistory(raw: unknown): SubmissionHistoryEntry[] {
  if (!raw) return [];
  const value = typeof raw === "string" ? safeJson(raw) : raw;
  return Array.isArray(value) ? (value as SubmissionHistoryEntry[]) : [];
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function rowToRecord(row: SubmissionRow): SubmissionRecord {
  return {
    ...row,
    status: normalizeStatus(row.status),
    paymentAmount:
      row.paymentAmount === null || row.paymentAmount === undefined
        ? null
        : Number(row.paymentAmount),
    paidTime: normalizeTime(row.paidTime),
    approveTime: normalizeTime(row.approveTime),
    expireAt: normalizeTime(row.expireAt),
    createTime: normalizeTime(row.createTime),
    statusHistory: parseHistory(row.statusHistory),
  };
}

const COLUMNS = [
  "`id`",
  "`userId`",
  "`name`",
  "`url`",
  "`category`",
  "`description`",
  "`contact`",
  "`status`",
  "`paymentStatus`",
  "`paymentAmount`",
  "`paymentOrderNo`",
  "`paidTime`",
  "`approveTime`",
  "`approveBy`",
  "`rejectReason`",
  "`expireAt`",
  "`createTime`",
  "`statusHistory`",
].join(", ");

/** 追加审计记录（MySQL 端 JSON_ARRAY_APPEND，避免并发读改写丢事件）。 */
async function appendHistory(
  id: string,
  entry: { from: SubmissionStatus | null; to: SubmissionStatus; by: string; note?: string | null }
) {
  await getDb().execute(
    `UPDATE \`nav_site_submission\`
     SET \`statusHistory\` = JSON_ARRAY_APPEND(COALESCE(\`statusHistory\`, JSON_ARRAY()), '$', CAST(? AS JSON))
     WHERE \`id\` = ? AND \`yn\` = 1`,
    [JSON.stringify({ ...entry, at: new Date().toISOString() }), id]
  );
}

/** 写入投稿；付费开关开启时进入「待支付」，关闭时直接「待审核」。 */
export async function createSubmission(
  input: CreateSubmissionInput,
  opts: { paymentEnabled: boolean; amount: string | null }
): Promise<SubmissionRecord> {
  const id = `sub_${randomBytes(12).toString("hex")}`;
  const now = new Date();
  const amount = opts.paymentEnabled && opts.amount ? Number(opts.amount) : null;
  const orderNo = opts.paymentEnabled
    ? `ORD_${randomBytes(8).toString("hex").toUpperCase()}`
    : null;
  const paymentStatus: PaymentStatus = opts.paymentEnabled ? "unpaid" : "not_required";
  const status: SubmissionStatus = opts.paymentEnabled ? "pending_payment" : "pending_review";
  // 归属身份：登录用户落 userId，审计字段同样落在人上，游客仍是 guest
  const userId = input.userId ?? null;
  const actor = userId ?? "guest";

  await getDb().execute(
    `INSERT INTO \`nav_site_submission\` (
       \`id\`, \`userId\`, \`name\`, \`url\`, \`category\`, \`description\`, \`contact\`,
       \`status\`, \`paymentStatus\`, \`paymentAmount\`, \`paymentOrderNo\`,
       \`createTime\`, \`createBy\`, \`updateTime\`, \`updateBy\`, \`statusHistory\`, \`yn\`
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS JSON), 1)`,
    [
      id,
      userId,
      input.name.trim().slice(0, 128),
      input.url.trim().slice(0, 1024),
      input.category ?? null,
      input.description ?? null,
      input.contact ?? null,
      status,
      paymentStatus,
      amount,
      orderNo,
      now,
      actor,
      now,
      actor,
      JSON.stringify([{ from: null, to: status, by: actor, note: null, at: now.toISOString() }]),
    ]
  );

  const created = await getSubmission(id);
  if (!created) throw new Error("投稿写入后读取失败");
  return created;
}

export async function getSubmission(id: string): Promise<SubmissionRecord | null> {
  const [rows] = await getDb().execute(
    `SELECT ${COLUMNS} FROM \`nav_site_submission\` WHERE \`id\` = ? AND \`yn\` = 1 LIMIT 1`,
    [id]
  );
  const row = (rows as SubmissionRow[])[0];
  return row ? rowToRecord(row) : null;
}

/** 后台审核列表，按投稿时间倒序。 */
export async function listSubmissions(limit = 100): Promise<SubmissionRecord[]> {
  const [rows] = await getDb().execute(
    `SELECT ${COLUMNS} FROM \`nav_site_submission\`
     WHERE \`yn\` = 1
     ORDER BY \`createTime\` DESC
     LIMIT ?`,
    [limit]
  );
  return (rows as SubmissionRow[]).map(rowToRecord);
}

/**
 * 我的投稿：按 userId 关联（013 起归属落在登录身份上）。
 * 旧版按 contact 字符串匹配，同名联系方式即可串号，已废弃。
 */
export async function listSubmissionsByUser(
  userId: string,
  limit = 50
): Promise<SubmissionRecord[]> {
  const [rows] = await getDb().execute(
    `SELECT ${COLUMNS} FROM \`nav_site_submission\`
     WHERE \`yn\` = 1 AND \`userId\` = ?
     ORDER BY \`createTime\` DESC
     LIMIT ?`,
    [userId, limit]
  );
  return (rows as SubmissionRow[]).map(rowToRecord);
}

/**
 * 后台标记已付（人工收款：转账截图核对后由管理员点确认）。
 * 只能从「待支付」推进到「待审核」，重复调用不会把已上线的单子打回去。
 */
export async function markSubmissionPaid(
  id: string,
  opts: { operator: string; note?: string | null }
): Promise<SubmissionRecord | null> {
  const current = await getSubmission(id);
  if (!current) return null;
  if (current.status !== "pending_payment") return current;

  const now = new Date();
  await getDb().execute(
    `UPDATE \`nav_site_submission\`
     SET \`paymentStatus\` = 'paid', \`paidTime\` = ?, \`status\` = 'pending_review',
         \`updateTime\` = ?, \`updateBy\` = ?
     WHERE \`id\` = ? AND \`yn\` = 1`,
    [now, now, opts.operator, id]
  );
  await appendHistory(id, {
    from: current.status,
    to: "pending_review",
    by: opts.operator,
    note: opts.note ?? "后台确认收款",
  });
  return getSubmission(id);
}

/**
 * 审核：approve 收录上线（写 expireAt）/ reject 驳回。
 * approve 的准入条件写在 UPDATE 的 WHERE 里：状态必须是 pending_review，
 * 即便绕过 UI 直接打接口也跳不过付款。
 */
export async function reviewSubmission(
  id: string,
  action: "approve" | "reject",
  opts: { reason?: string | null; approver: string }
): Promise<{ record: SubmissionRecord | null; error?: string }> {
  const current = await getSubmission(id);
  if (!current) return { record: null, error: "投稿不存在" };

  const now = new Date();

  if (action === "approve") {
    if (current.paymentStatus === "unpaid") {
      return { record: current, error: "投稿尚未完成付费，无法收录" };
    }
    if (current.status !== "pending_review") {
      return { record: current, error: `当前状态（${current.status}）不可收录` };
    }
    const expireAt = new Date(now.getTime() + LISTING_DAYS * 24 * 60 * 60 * 1000);
    await getDb().execute(
      `UPDATE \`nav_site_submission\`
       SET \`status\` = 'live', \`approveTime\` = ?, \`approveBy\` = ?, \`expireAt\` = ?,
           \`rejectReason\` = NULL, \`updateTime\` = ?, \`updateBy\` = ?
       WHERE \`id\` = ? AND \`yn\` = 1 AND \`status\` = 'pending_review'`,
      [now, opts.approver, expireAt, now, opts.approver, id]
    );
    await appendHistory(id, {
      from: current.status,
      to: "live",
      by: opts.approver,
      note: `收录 ${LISTING_DAYS} 天，到期 ${expireAt.toISOString().slice(0, 10)}`,
    });
    return { record: await getSubmission(id) };
  }

  await getDb().execute(
    `UPDATE \`nav_site_submission\`
     SET \`status\` = 'rejected', \`rejectReason\` = ?,
         \`updateTime\` = ?, \`updateBy\` = ?
     WHERE \`id\` = ? AND \`yn\` = 1 AND \`status\` IN ('pending_payment','pending_review')`,
    [opts.reason?.slice(0, 500) ?? null, now, opts.approver, id]
  );
  await appendHistory(id, {
    from: current.status,
    to: "rejected",
    by: opts.approver,
    note: opts.reason ?? null,
  });
  return { record: await getSubmission(id) };
}

/** 30 天内到期的收录单：后台临期列表用，按到期时间升序（最急的排最前）。 */
export async function listExpiringSoon(days = EXPIRING_WINDOW_DAYS): Promise<SubmissionRecord[]> {
  const [rows] = await getDb().execute(
    `SELECT ${COLUMNS} FROM \`nav_site_submission\`
     WHERE \`yn\` = 1 AND \`status\` = 'live'
       AND \`expireAt\` IS NOT NULL
       AND \`expireAt\` <= DATE_ADD(NOW(), INTERVAL ? DAY)
     ORDER BY \`expireAt\` ASC
     LIMIT 100`,
    [days]
  );
  return (rows as SubmissionRow[]).map(rowToRecord);
}

/** 一键延期：以「现在 / 原到期时间」中较晚者为起点顺延，可对已到期单复活。 */
export async function extendListing(
  id: string,
  opts: { operator: string; days?: number }
): Promise<SubmissionRecord | null> {
  const current = await getSubmission(id);
  if (!current) return null;
  if (current.status !== "live" && current.status !== "expired") return current;

  const days = opts.days ?? LISTING_DAYS;
  const base = current.expireAt ? new Date(current.expireAt) : new Date();
  const from = base.getTime() > Date.now() ? base : new Date();
  const expireAt = new Date(from.getTime() + days * 24 * 60 * 60 * 1000);

  await getDb().execute(
    `UPDATE \`nav_site_submission\`
     SET \`status\` = 'live', \`expireAt\` = ?, \`updateTime\` = NOW(), \`updateBy\` = ?
     WHERE \`id\` = ? AND \`yn\` = 1`,
    [expireAt, opts.operator, id]
  );
  await appendHistory(id, {
    from: current.status,
    to: "live",
    by: opts.operator,
    note: `延期 ${days} 天至 ${expireAt.toISOString().slice(0, 10)}`,
  });
  return getSubmission(id);
}

/** 一键下架：live → expired，到期时间落到当下。 */
export async function expireListing(
  id: string,
  opts: { operator: string; note?: string | null }
): Promise<SubmissionRecord | null> {
  const current = await getSubmission(id);
  if (!current || current.status !== "live") return current;
  const now = new Date();
  await getDb().execute(
    `UPDATE \`nav_site_submission\`
     SET \`status\` = 'expired', \`expireAt\` = ?, \`updateTime\` = ?, \`updateBy\` = ?
     WHERE \`id\` = ? AND \`yn\` = 1`,
    [now, now, opts.operator, id]
  );
  await appendHistory(id, { from: current.status, to: "expired", by: opts.operator, note: opts.note ?? "后台下架" });
  return getSubmission(id);
}

/**
 * 已到期但仍标记 live 的单子批量转 expired（可由定时任务调用，页面读取不自动改状态）。
 * 返回本次处理的条数。
 */
export async function sweepExpiredListings(operator = "system"): Promise<number> {
  const now = new Date();
  const [rows] = await getDb().execute(
    `SELECT ${COLUMNS} FROM \`nav_site_submission\`
     WHERE \`yn\` = 1 AND \`status\` = 'live' AND \`expireAt\` IS NOT NULL AND \`expireAt\` <= NOW()`
  );
  const list = (rows as SubmissionRow[]).map(rowToRecord);
  for (const item of list) {
    await getDb().execute(
      `UPDATE \`nav_site_submission\`
       SET \`status\` = 'expired', \`updateTime\` = ?, \`updateBy\` = ?
       WHERE \`id\` = ? AND \`yn\` = 1`,
      [now, operator, item.id]
    );
    await appendHistory(item.id, { from: "live", to: "expired", by: operator, note: "到期自动下架" });
  }
  return list.length;
}

/** 已上线且在有效期内的收录单，供前台站点流合并展示。 */
export async function listApprovedListings(limit = 12): Promise<SubmissionRecord[]> {
  const [rows] = await getDb().execute(
    `SELECT ${COLUMNS} FROM \`nav_site_submission\`
     WHERE \`yn\` = 1 AND \`status\` = 'live' AND (\`expireAt\` IS NULL OR \`expireAt\` > NOW())
     ORDER BY \`approveTime\` DESC
     LIMIT ?`,
    [limit]
  );
  return (rows as SubmissionRow[]).map(rowToRecord);
}
