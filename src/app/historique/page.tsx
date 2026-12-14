import type { Metadata } from "next";
import { GameList, type GameRow } from "@/components/GameList";
import { Pager } from "@/components/Pager";
import { getDb, getVersion } from "@/lib/views";

export const metadata: Metadata = { title: "Historique" };
const PER_PAGE = 20;

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const [db, version, sp] = await Promise.all([getDb(), getVersion(), searchParams]);
  const players = new Map(db.players.map((p) => [p.id, p]));
  const all: GameRow[] = db.games
    .filter((g) => players.get(g.playerId)?.active)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .map((g) => ({ ...g, playerName: players.get(g.playerId)!.riotName }));
  const pageCount = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const page = Math.min(pageCount, Math.max(1, Number(sp.page) || 1));
  const rows = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <>
      <section className="page-head glass">
        <h1>Historique</h1>
        <p className="muted">
          Toutes les games de tout le monde, de la plus récente à la plus ancienne · {all.length} game{all.length > 1 ? "s" : ""}
        </p>
      </section>
      <section className="glass card-pad" style={{ display: "grid", gap: 16 }}>
        <GameList games={rows} version={version} showPlayer puuids={db.players.flatMap((p) => (p.puuid ? [p.puuid] : []))} />
        <Pager page={page} pageCount={pageCount} href={(p) => `/historique?page=${p}`} />
      </section>
    </>
  );
}
