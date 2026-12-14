import { NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getLeaderboard();
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
