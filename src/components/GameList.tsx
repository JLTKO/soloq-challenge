"use client";

import { useEffect, useState } from "react";
import type { Participant, PlayerGame } from "@/lib/domain/types";
import { formatDateTime, formatGameLength } from "@/lib/domain/time";
import { ChampIcon, Delta } from "./visuals";

const POS_FR: Record<string, string> = { TOP: "Top", JUNGLE: "Jungle", MIDDLE: "Mid", BOTTOM: "ADC", UTILITY: "Support" };
export const posFr = (r: string) => POS_FR[r] ?? (r || "?");

export interface GameRow extends PlayerGame {
  playerName?: string;
}

interface MatchDetail {
  matchId: string;
  startedAt: string;
  durationS: number;
  participants: Participant[];
}

/** Liste des games ; un clic ouvre une ui-dialog avec les 10 joueurs de la partie. */
export function GameList({ games, version, showPlayer = false, puuids = [] }: { games: GameRow[]; version: string; showPlayer?: boolean; puuids?: string[] }) {
  const [selected, setSelected] = useState<GameRow | null>(null);
  const [detail, setDetail] = useState<MatchDetail | null>(null);
  const [error, setError] = useState(false);
  const dialogId = "detail-game";

  useEffect(() => {
    if (!selected) return;
    let off = false;
    setDetail(null);
    setError(false);
    fetch(`/api/match/${selected.matchId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: MatchDetail) => !off && setDetail(d))
      .catch(() => !off && setError(true));
    return () => {
      off = true;
    };
  }, [selected]);

  if (games.length === 0) return <p className="muted">Aucune game encore.</p>;

  return (
    <>
      <ul className="games" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {games.map((g) => {
          const kda = g.deaths === 0 ? "Parfait" : ((g.kills + g.assists) / g.deaths).toFixed(2);
          const csMin = (g.cs / Math.max(1, g.durationS / 60)).toFixed(1);
          return (
            <li key={`${g.playerId}-${g.matchId}`}>
              <ui-dialog-trigger for={dialogId}>
                <button type="button" className="game-row" data-result={g.win ? "W" : "L"} onClick={() => setSelected(g)}>
                  <ChampIcon champion={g.champion} version={version} size={40} />
                  <span className="main">
                    <span className="line1">
                      {showPlayer && <span>{g.playerName}</span>}
                      <span className={showPlayer ? "muted" : undefined}>{g.champion}</span>
                      <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>{posFr(g.role)}</span>
                    </span>
                    <span className="line2 num">
                      <span>{g.kills}/{g.deaths}/{g.assists} · KDA {kda}</span>
                      <span>{csMin} CS/min</span>
                      <span>{formatGameLength(g.durationS)}</span>
                      <span>{formatDateTime(g.startedAt)}</span>
                    </span>
                  </span>
                  <span className="side">
                    <span className={`res-label ${g.win ? "W" : "L"}`}>{g.win ? "Victoire" : "Défaite"}</span>
                    {g.lpStatus === "placement" ? (
                      <span className="approx">Placement</span>
                    ) : g.lpStatus === "pending" ? (
                      <span className="approx">LP en attente</span>
                    ) : (
                      <Delta value={g.lpDelta} approx={g.lpApprox} />
                    )}
                  </span>
                </button>
              </ui-dialog-trigger>
            </li>
          );
        })}
      </ul>

      <ui-dialog id={dialogId}>
        <ui-dialog-backdrop hidden />
        <ui-dialog-content hidden className="sheet">
          <div className="sheet-head">
            <div>
              <ui-dialog-title>
                {selected ? `${selected.champion} — ${selected.win ? "Victoire" : "Défaite"}` : "Détail de la partie"}
              </ui-dialog-title>
              <ui-dialog-description className="muted" style={{ fontSize: 13 }}>
                {selected && `${formatDateTime(selected.startedAt)} · ${formatGameLength(selected.durationS)}`}
                {selected?.lpApprox && " · LP approximatifs (plusieurs games entre deux relevés)"}
              </ui-dialog-description>
            </div>
            <ui-dialog-close>
              <button type="button" className="btn btn-icon close-x" aria-label="Fermer" />
            </ui-dialog-close>
          </div>
          {error && <p className="notice err">Impossible de charger la partie.</p>}
          {!detail && !error && <div className="skeleton" style={{ height: 300 }} aria-label="Chargement" />}
          {detail && (
            <div className="teams">
              {[100, 200].map((team) => {
                const ps = detail.participants.filter((p) => p.teamId === team);
                const win = ps[0]?.win;
                return (
                  <section key={team} className="team">
                    <h3 className={win ? "W" : "L"}>{team === 100 ? "Équipe bleue" : "Équipe rouge"} · {win ? "Victoire" : "Défaite"}</h3>
                    <ul>
                      {ps.map((p) => (
                        <li key={p.puuid} data-me={puuids.includes(p.puuid) || p.riotId === selected?.playerName ? "" : undefined}>
                          <ChampIcon champion={p.champion} version={version} />
                          <span className="nm">{p.riotId}</span>
                          <span className="num muted">{p.kills}/{p.deaths}/{p.assists} · {p.cs} cs</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </ui-dialog-content>
      </ui-dialog>
    </>
  );
}
