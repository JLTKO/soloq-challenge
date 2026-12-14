import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runSync } from "@/lib/riot/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request): boolean {
  const secret = process.env.SYNC_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const given = Buffer.from(header.replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Appelé toutes les 3 minutes par pg_cron (Supabase) avec « Authorization: Bearer SYNC_SECRET ». */
export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const result = await runSync();
  return NextResponse.json(result, { status: result.status === "error" ? 502 : 200 });
}
