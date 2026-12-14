import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Since } from "@/components/Since";
import { ChampIcon, PlayerAvatar } from "@/components/visuals";
import { ROLE_FR } from "@/lib/labels";
import { challengePhase } from "@/lib/domain/time";
import { getDb, getVersion } from "@/lib/views";

export const metadata: Metadata = { title: "En direct" };

export default async function LivePage() {
  const [db, version] = await Promise.all([getDb(), getVersion()]);
  const now = Date.now();
  const phase = challengePhase(db.challenge.startAt, db.challenge.endAt, now);
  const live = db.live
    .map((l) => ({ l, p: db.players.find((p) => p.id === l.playerId && p.active) }))
    .filter((x): x is { l: (typeof db.live)[number]; p: NonNullable<typeof x.p> } => !!x.p)
    .sort((a, b) => Date.parse(a.l.startedAt ?? a.l.checkedAt) - Date.parse(b.l.startedAt ?? b.l.checkedAt));
  const idle = db.players.filter((p) => p.active && !live.some((x) => x.p.id === p.id));

  return (
    <>
      <AutoRefresh seconds={60} />
      <section className="page-head glass">
        <h1>En direct</h1>
        <p className="muted">Qui est en game de classée solo en ce moment. Mise à jour automatique toutes les minutes.</p>
      </section>
      {live.length === 0 ? (
        <section className="glass empty">
          <span className="big">Personne en game</span>
          <span>{phase === "running" ? "Tout le monde fait une pause… pour l'instant." : phase === "ended" ? "Le challenge est terminé." : "Le challenge n'a pas encore commencé."}</span>
        </section>
      ) : (
        <section className="live-grid" aria-label="Parties en cours">
          {live.map(({ l, p }) => (
            <article key={p.id} className="live-card glass">
              {l.champion ? <ChampIcon champion={l.champion} version={version} size={64} /> : <PlayerAvatar player={p} version={version} size={64} />}
              <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
                <span className="live-badge" style={{ width: "fit-content" }}>En game</span>
                <Link href={`/joueur/${p.slug}`} style={{ fontWeight: 700, fontSize: 17, textDecoration: "none" }}>
                  {p.riotName}<span className="muted" style={{ fontWeight: 400 }}>#{p.riotTag}</span>
                </Link>
                <span className="muted">
                  {l.champion ?? "Champion inconnu"} · {ROLE_FR[p.role]} ·{" "}
                  {l.startedAt ? <>depuis <Since iso={l.startedAt} initialNow={now} /></> : "chargement de la partie"}
                </span>
              </div>
            </article>
          ))}
        </section>
      )}
      {idle.length > 0 && (
        <section className="glass card-pad">
          <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>Pas en game</h2>
          <ul className="list-plain">
            {idle.map((p) => (
              <li key={p.id}>
                <PlayerAvatar player={p} version={version} size={28} />
                <Link href={`/joueur/${p.slug}`} style={{ textDecoration: "none" }}>{p.riotName}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
