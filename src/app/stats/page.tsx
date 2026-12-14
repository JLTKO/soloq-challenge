import type { Metadata } from "next";
import Link from "next/link";
import { PlayerAvatar } from "@/components/visuals";
import { computeRecords } from "@/lib/domain/stats";
import { getDb, getVersion } from "@/lib/views";

export const metadata: Metadata = { title: "Stats" };

export default async function StatsPage() {
  const [db, version] = await Promise.all([getDb(), getVersion()]);
  const records = computeRecords(db.players, db.games);
  return (
    <>
      <section className="page-head glass">
        <h1>Records et trophées</h1>
        <p className="muted">Les exploits (et les drames) du challenge.</p>
      </section>
      {records.length === 0 ? (
        <section className="glass empty">
          <span className="big">Aucune game encore</span>
          <span>Les records apparaîtront dès les premières parties.</span>
        </section>
      ) : (
        <section className="records" aria-label="Records">
          {records.map((r) => (
            <article key={r.id} className="record glass">
              <span className="emoji" aria-hidden="true">{r.emoji}</span>
              <h2 className="t" style={{ fontFamily: "inherit", letterSpacing: 0 }}>{r.title}</h2>
              <span className="v num">{r.value}</span>
              {r.player && (
                <Link href={`/joueur/${r.player.slug}`} className="w" style={{ display: "flex", gap: 8, alignItems: "center", textDecoration: "none" }}>
                  <PlayerAvatar player={r.player} version={version} size={28} />
                  {r.player.riotName}
                </Link>
              )}
              {r.detail && <span className="muted" style={{ fontSize: 13 }}>{r.detail}</span>}
            </article>
          ))}
        </section>
      )}
    </>
  );
}
