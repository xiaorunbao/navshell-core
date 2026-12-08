import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

/**
 * 公开版样品下载（导出时替换云端实现，路径不变）。
 *
 * 与云端版的差别：不发令牌、不校验线索意图、不记漏斗。
 * 白名单仍保留——路径不拼接用户输入，避免把 data/samples 目录变成任意文件读取。
 */
const SAMPLES: Record<string, { json: string; zip: string }> = {
  "ai-tools-2026Q4": {
    json: "ai-tools-2026Q4-sample.json",
    zip: "ai-tools-2026Q4-sample.zip",
  },
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const sample = SAMPLES[id];
  if (!sample) {
    return NextResponse.json({ ok: false, error: "样品不存在" }, { status: 404 });
  }

  const asJson = new URL(request.url).searchParams.get("format") === "json";
  const file = asJson ? sample.json : sample.zip;
  try {
    const content = await readFile(join(process.cwd(), "data", "samples", file));
    return new NextResponse(content, {
      headers: {
        "Content-Type": asJson ? "application/json; charset=utf-8" : "application/zip",
        "Content-Disposition": `attachment; filename="${file}"`,
        "Content-Length": String(content.length),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "样品包缺失，请先运行 node scripts/package-sample.mjs" },
      { status: 503 }
    );
  }
}