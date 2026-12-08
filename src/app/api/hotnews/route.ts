import { NextResponse } from "next/server";
import { getHotBoards } from "@/lib/hotnews";

/** 右栏热点卡：客户端挂载后拉一次，服务端 5 分钟缓存，接口挂了返回 live=false 的空榜。 */
export async function GET() {
  const boards = await getHotBoards();
  return NextResponse.json(
    { ok: true, boards },
    { headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=600" } }
  );
}
