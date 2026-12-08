import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { getDb } from "@/lib/db";
import { resolveSettings, SETTING_KEYS, type NavSettings } from "@/lib/settings-shared";

/**
 * 配置读取：60 秒缓存 + `nav-setting` 标签，后台改完调 `revalidateTag("nav-setting")` 立即生效，
 * 没接后台的环境最多等 1 分钟——比每次请求都打库温和得多。
 * 读库失败不抛错，回落到内置默认值：库抖一下就整站白屏，比换不了品牌更糟。
 */
export const getSettings = unstable_cache(
  async (): Promise<NavSettings> => {
    try {
      const [rows] = await getDb().execute(
        "SELECT `keyName`,`value` FROM `nav_setting` WHERE `yn`=1"
      );
      return resolveSettings(rows as { keyName: string; value: string | null }[]);
    } catch (error) {
      console.error("[settings] 读取失败，使用默认品牌配置：", error);
      return resolveSettings([]);
    }
  },
  ["nav-settings"],
  { revalidate: 60, tags: ["nav-setting"] }
);

/**
 * 站点根地址优先级：配置表 > APP_URL > 本地默认。
 * sitemap / canonical / OG 全部走这里，避免一处处手写 localhost。
 */
export function siteBaseUrl(settings: NavSettings): string {
  const configured = settings.siteUrl.trim();
  const fallback = process.env.APP_URL?.trim() || "http://localhost:3000";
  return (configured || fallback).replace(/\/$/, "");
}

/**
 * 配置写入（后台「站点设置」页用）：只放行 SETTING_KEYS 登记过的键，
 * 逐键 upsert；写完立刻 revalidateTag("nav-setting") + 布局级 revalidatePath，
 * 让「改完马上看到」成立，而不是干等 60 秒缓存。
 */
export async function saveSettings(
  values: Record<string, string>
): Promise<{ ok: boolean; updated?: number; error?: string }> {
  const entries = Object.entries(values)
    .map(([key, value]) => [key, String(value ?? "").slice(0, 2000)] as const)
    .filter(([key]) => key in SETTING_KEYS);
  if (!entries.length) return { ok: false, error: "没有可更新的配置项" };

  for (const [keyName, value] of entries) {
    await getDb().execute(
      `INSERT INTO \`nav_setting\` (\`keyName\`,\`value\`,\`yn\`) VALUES (?,?,1)
       ON DUPLICATE KEY UPDATE \`value\`=VALUES(\`value\`), \`updateTime\`=CURRENT_TIMESTAMP, \`yn\`=1`,
      [keyName, value]
    );
  }
  revalidateTag("nav-setting", "max");
  // 首页等 ISR 页面渲染结果里也带着品牌文案，只清数据缓存不够，布局级一起刷
  revalidatePath("/", "layout");
  return { ok: true, updated: entries.length };
}

/** 后台设置页用的原始键值清单（含 remark），不经过缓存，保证打开即是库里最新。 */
export async function listRawSettings(): Promise<
  { keyName: string; value: string | null; remark: string | null }[]
> {
  const [rows] = await getDb().execute(
    "SELECT `keyName`,`value`,`remark` FROM `nav_setting` WHERE `yn`=1 ORDER BY `keyName` ASC"
  );
  return rows as { keyName: string; value: string | null; remark: string | null }[];
}
