import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameList } from "@/components/GameList";
import { ScoreChart } from "@/components/ScoreChart";
import { ROLE_FR } from "@/lib/labels";
import { IconExternal } from "@/components/icons";
import { ChampIcon, Delta, PlayerAvatar, RankEmblem } from "@/components/visuals";
import { bestSnapshot, championLines, playerEvents } from "@/lib/domain/player";
import { rankLabel } from "@/lib/domain/score";
import { computeStandings, longestStreaks, scoreSeries, streakLabel } from "@/lib/domain/standings";
import { formatDateTime, formatDuration } from "@/lib/domain/time";
import { getDb, getVersion } from "@/lib/views";
import { leagueOfGraphsUrl, opggUrl } from "@/lib/urls";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const p = db.players.find((x) => x.slug === slug);
  return { title: p ? `${p.riotName}#${p.riotTag}` : "Joueur" };
}

export default async function PlayerPage({ params }: Props) {
  const { slug } = await params;
  const [db, version] = await Promise.all([getDb(), getVersion()]);
  const now = Date.now();
  const standing = computeStandings(db, now).find((s) => s.player.slug === slug);
  if (!standing) notFound();
  const p = standing.player;
  const games = db.games.filter((g) => g.playerId === p.id).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const snaps = db.snapshots.filter((s) => s.playerId === p.id);
  const startMs = db.challenge.startAt ? Date.parse(db.challenge.startAt) : now;
  const endMs = db.challenge.endAt ? Date.parse(db.challenge.endAt) : now;
  const best = bestSnapshot(snaps, startMs);
  const streaks = longestStreaks(games);
  const champs = championLines(games);
  const events = playerEvents(snaps, standing.adjustments, startMs);
  const series = scoreSeries(db, p.id);

  return (
    <>
      <section className="profile-head glass" style={{ "--accent": p.color } as React.CSSProperties}>
        <PlayerAvatar player={p} version={version} size={72} />
        <div style={{ display: "grid", gap: 6, flex: "1 1 220px", minWidth: 0 }}>
          <h1>
            {p.riotName}
            <span className="muted" style={{ fontWeight: 500 }}>#{p.riotTag}</span>
          </h1>
          <div className="rank-cell" data-tier={standing.tier ?? "NONE"} style={{ flexWrap: "wrap" }}>
            <RankEmblem tier={standing.tier} size={26} />
            <span className="rank-name">{standing.rankText}</span>
            {!standing.inPlacement && <span className="muted num">· {standing.lp} LP</span>}
            <span className="muted">· {ROLE_FR[p.role]} · {standing.position}{standing.position === 1 ? "er" : "e"} du classement</span>
            {standing.live && <span className="live-badge">En game</span>}
          </div>
        </div>
        <div className="ext-links">
          <a className="btn" href={opggUrl(p.riotName, p.riotTag)} target="_blank" rel="noopener noreferrer">op.gg <IconExternal /></a>
          <a className="btn" href={leagueOfGraphsUrl(p.riotName, p.riotTag)} target="_blank" rel="noopener noreferrer">League of Graphs <IconExternal /></a>
        </div>
      </section>

      <section className="glass card-pad" aria-label="Chiffres clés">
        <div className="kpis">
          <div className="kpi"><div className="v num">{standing.inPlacement ? "–" : standing.score}</div><div className="l">score (pts)</div></div>
          <div className="kpi"><div className="v"><Delta value={standing.gain} /></div><div className="l">depuis le début</div></div>
          <div className="kpi"><div className="v" style={{ fontSize: "1.05rem" }}>{best ? rankLabel(best.tier, best.rank) : "–"}</div><div className="l">meilleur rang atteint{best ? ` (${best.lp} LP)` : ""}</div></div>
          <div className="kpi"><div className="v num">{standing.wins}V {standing.losses}D</div><div className="l">{standing.games ? `${Math.round(standing.winrate * 100)} % de victoires` : "aucune game"}</div></div>
          <div className="kpi"><div className="v num">{streaks.bestWin}V</div><div className="l">meilleure série</div></div>
          <div className="kpi"><div className="v num">{streaks.worstLoss}D</div><div className="l">pire série</div></div>
          <div className="kpi"><div className="v num">{streakLabel(standing.streak)}</div><div className="l">série en cours</div></div>
          <div className="kpi"><div className="v"><Delta value={standing.todayDelta} /></div><div className="l">aujourd&apos;hui</div></div>
        </div>
        {standing.adjustments.length > 0 && (
          <p className="notice warn" style={{ marginTop: 12 }}>
            Score modifié par l&apos;admin :{" "}
            {standing.adjustments.map((a) => `${a.value > 0 ? "+" : "−"}${Math.abs(a.value)} LP (${a.reason})`).join(", ")}
          </p>
        )}
      </section>

      <ui-tabs className="tabs" default-value="resume">
        <ui-tabs-list aria-label="Sections de la fiche">
          <ui-tabs-tab value="resume"><button type="button">Résumé</button></ui-tabs-tab>
          <ui-tabs-tab value="historique"><button type="button">Historique ({games.length})</button></ui-tabs-tab>
          <ui-tabs-tab value="champions"><button type="button">Champions</button></ui-tabs-tab>
          <ui-tabs-indicator />
        </ui-tabs-list>

        <ui-tabs-panel value="resume">
          <div className="grid-2">
            <section className="glass card-pad" aria-labelledby="titre-courbe">
              <div className="section-title" style={{ marginBottom: 10 }}>
                <h2 id="titre-courbe">Score pendant le challenge</h2>
                <span className="muted" style={{ fontSize: 13 }}>score absolu, corrections comprises</span>
              </div>
              <ScoreChart points={series} color={p.color} startMs={startMs} endMs={endMs} nowMs={now} />
            </section>
            <section className="glass card-pad tl" aria-labelledby="titre-moments">
              <h2 id="titre-moments" style={{ fontSize: "1.1rem", marginBottom: 12 }}>Moments marquants</h2>
              {events.length === 0 ? (
                <p className="muted">Rien de marquant pour l&apos;instant.</p>
              ) : (
                <ui-timeline aria-label="Moments marquants">
                  {events.slice(0, 12).map((e, i) => (
                    <ui-timeline-item key={`${e.at}-${i}`} data-kind={e.kind}>
                      <ui-timeline-marker />
                      {i < Math.min(events.length, 12) - 1 && <ui-timeline-connector />}
                      <ui-timeline-title>{e.title}</ui-timeline-title>
                      <ui-timeline-time>
                        <time dateTime={e.at}>{formatDateTime(e.at)}</time>
                      </ui-timeline-time>
                      {e.detail && <ui-timeline-description className="muted">{e.detail}</ui-timeline-description>}
                    </ui-timeline-item>
                  ))}
                </ui-timeline>
              )}
              {standing.live && standing.live.startedAt && (
                <p className="muted" style={{ marginTop: 12 }}>En game depuis {formatDuration(now - Date.parse(standing.live.startedAt))}.</p>
              )}
            </section>
          </div>
        </ui-tabs-panel>

        <ui-tabs-panel value="historique" hidden>
          <section className="glass card-pad">
            <GameList games={games} version={version} puuids={p.puuid ? [p.puuid] : []} />
          </section>
        </ui-tabs-panel>

        <ui-tabs-panel value="champions" hidden>
          <section className="glass card-pad">
            {champs.length === 0 ? (
              <p className="muted">Aucune game encore.</p>
            ) : (
              <table className="champ-table">
                <caption className="sr-only">Statistiques par champion</caption>
                <thead>
                  <tr>
                    <th scope="col">Champion</th>
                    <th scope="col" className="r">Games</th>
                    <th scope="col" className="r">Winrate</th>
                    <th scope="col" className="r">KDA moyen</th>
                    <th scope="col" className="r">LP</th>
                  </tr>
                </thead>
                <tbody>
                  {champs.map((c) => (
                    <tr key={c.champion}>
                      <td><span style={{ display: "flex", gap: 8, alignItems: "center" }}><ChampIcon champion={c.champion} version={version} size={28} />{c.champion}</span></td>
                      <td className="r num">{c.games}</td>
                      <td className="r num">{Math.round(c.winrate * 100)} %</td>
                      <td className="r num">{c.kda.toFixed(2)}</td>
                      <td className="r"><Delta value={c.lp} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </ui-tabs-panel>
      </ui-tabs>
    </>
  );
}
