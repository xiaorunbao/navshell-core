import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

/**
 * 公开版源码下载（导出时替换云端实现，路径不变）。
 *
 * 与云端版的差别：这里不发令牌、不记线索、不写漏斗。
 * 公开版本来就没有线索库和漏斗表，留资是私有仓的获客装置，不该跟着免费壳一起发出去。
 * 好处是自部署的人拿到就能直接 `/api/source` 下载，不用先填表单。
 */
export async function GET() {
  const file = join(process.cwd(), "data", "downloads", "nav-shell-src.zip");
  try {
    const info = await stat(file);
    if (!info.isFile() || info.size === 0) throw new Error("empty");
  } catch {
    // 源码包是按版本生成的产物，仓库里不带；没有就明确告诉对方去跑打包脚本
    return NextResponse.json(
      { ok: false, error: "源码包尚未生成，请先运行 node scripts/package-source.mjs" },
      { status: 503 }
    );
  }

  const content = await readFile(file);
  return new NextResponse(content, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="nav-shell-src.zip"',
      "Content-Length": String(content.length),
      "Cache-Control": "no-store",
    },
  });
}