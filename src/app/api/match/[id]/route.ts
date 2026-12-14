import { NextResponse } from "next/server";
import { getRepo } from "@/lib/data";

/** Les 10 joueurs d'une partie (pour la fenêtre de détail). Les détails ne changent jamais : cache long. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Z0-9]+_\d+$/.test(id)) return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  const match = await getRepo().getMatch(id);
  if (!match) return NextResponse.json({ error: "Partie inconnue" }, { status: 404 });
  return NextResponse.json(
    { matchId: match.matchId, startedAt: match.startedAt, durationS: match.durationS, participants: match.participants },
    { headers: { "Cache-Control": "public, max-age=86400, immutable" } },
  );
}
