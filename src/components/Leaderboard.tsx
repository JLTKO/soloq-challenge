"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Standing } from "@/lib/domain/standings";
import { streakLabel } from "@/lib/domain/standings";
import type { LeaderboardPayload } from "@/lib/views";
import { formatDuration } from "@/lib/domain/time";
import { ROLES } from "@/lib/domain/types";
import { ChampIcon, Delta, PlayerAvatar, RankEmblem, WinrateMeter } from "./visuals";
import { IconSearch } from "./icons";
import { useUiEvent } from "./useUiEvent";

export const ROLE_FR: Record<string, string> = { TOP: "Top", JUNGLE: "Jungle", MID: "Mid", ADC: "ADC", SUPPORT: "Support" };
const REFRESH_MS = 60_000;

function Movement({ s }: { s: Standing }) {
  if (s.previousPosition === null) return null;
  const d = s.previousPosition - s.position;
  if (d === 0) return <span className="move same" aria-label="Même place qu'hier">=</span>;
  return d > 0 ? (
    <span className="move up" aria-label={`Gagne ${d} place${d > 1 ? "s" : ""} depuis hier`}>▲{d}</span>
  ) : (
    <span className="move down" aria-label={`Perd ${-d} place${d < -1 ? "s" : ""} depuis hier`}>▼{-d}</span>
  );
}

function Adjusted({ s }: { s: Standing }) {
  if (!s.adjustments.length) return null;
  const txt = s.adjustments.map((a) => `${a.value > 0 ? "+" : "−"}${Math.abs(a.value)} LP : ${a.reason}`).join(" · ");
  return (
    <ui-tooltip>
      <ui-tooltip-trigger>
        <button type="button" className="adjusted">Score modifié</button>
      </ui-tooltip-trigger>
      <ui-tooltip-content>{txt}</ui-tooltip-content>
    </ui-tooltip>
  );
}

/** Aperçu du joueur au survol — ui-hover-card autour du lien vers sa fiche. */
function PlayerLink({ s, version }: { s: Standing; version: string }) {
  const p = s.player;
  return (
    <ui-hover-card>
      <ui-hover-card-trigger>
        <Link href={`/joueur/${p.slug}`}>
          {p.riotName}
          <span className="tag">#{p.riotTag}</span>
        </Link>
      </ui-hover-card-trigger>
      <ui-hover-card-content hidden>
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
          <PlayerAvatar player={p} version={version} size={44} />
          <div>
            <strong>{p.riotName}</strong>
            <div className="muted" style={{ fontSize: 13 }}>{ROLE_FR[p.role]} · {s.rankText}</div>
          </div>
        </div>
        <div className="num" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 13 }}>
          <span className="muted">Depuis le début</span>
          <span style={{ textAlign: "right" }}><Delta value={s.gain} /></span>
          <span className="muted">Aujourd&apos;hui</span>
          <span style={{ textAlign: "right" }}><Delta value={s.todayDelta} /></span>
          <span className="muted">Bilan</span>
          <span style={{ textAlign: "right" }}>{s.wins}V {s.losses}D</span>
        </div>
      </ui-hover-card-content>
    </ui-hover-card>
  );
}

function Podium({ rows, version }: { rows: Standing[]; version: string }) {
  if (rows.length === 0) return null;
  return (
    <section aria-label="Podium" className="podium">
      {rows.slice(0, 3).map((s) => (
        <Link key={s.player.id} href={`/joueur/${s.player.slug}`} className="podium-card glass" data-place={s.position}>
          <span className="place">{s.position === 1 ? "1er" : `${s.position}e`}</span>
          <PlayerAvatar player={s.player} version={version} size={s.position === 1 ? 64 : 48} />
          <span className="name">{s.player.riotName}</span>
          <span className="score num" data-tier={s.tier ?? "NONE"}>
            {s.inPlacement ? "Placement" : `${s.score} pts`}
          </span>
          <span className="gain num"><Delta value={s.gain} /></span>
          {s.position === 1 && <span className="muted" style={{ fontSize: 12 }}>🎁 skin en vue</span>}
        </Link>
      ))}
    </section>
  );
}

export function Leaderboard({ initial, version }: { initial: LeaderboardPayload; version: string }) {
  const [data, setData] = useState(initial);
  const [role, setRole] = useState("ALL");
  const [query, setQuery] = useState("");
  const last = useRef(initial);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/leaderboard", { cache: "no-store" });
        if (!res.ok || stop) return;
        const next = (await res.json()) as LeaderboardPayload;
        const changes = describeChanges(last.current, next);
        last.current = next;
        setData(next);
        if (changes) {
          const { toast } = await import("@ui-sdk/web/toast");
          toast("Classement mis à jour", { description: changes });
        }
      } catch {
        /* réseau coupé : on réessaie au prochain tour */
      }
    };
    const id = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const roleRef = useUiEvent<{ value: string }>("valuechange", (d) => setRole(d.value));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.standings.filter(
      (s) => (role === "ALL" || s.player.role === role) && (!q || `${s.player.riotName}#${s.player.riotTag}`.toLowerCase().includes(q)),
    );
  }, [data, role, query]);

  const filtered = role !== "ALL" || query.trim() !== "";

  return (
    <>
      <Podium rows={data.standings} version={version} />
      <section className="board glass" aria-labelledby="titre-classement">
        <div className="toolbar">
          <h2 id="titre-classement" style={{ fontSize: "1.2rem" }}>Classement</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", flex: "1 1 auto", justifyContent: "flex-end" }}>
            <div className="seg-scroll">
              <ui-segmented-control ref={roleRef} className="seg" default-value="ALL" aria-label="Filtrer par rôle">
                <ui-segmented-control-indicator />
                <ui-segmented-control-item value="ALL">Tous</ui-segmented-control-item>
                {ROLES.map((r) => (
                  <ui-segmented-control-item key={r} value={r}>{ROLE_FR[r]}</ui-segmented-control-item>
                ))}
              </ui-segmented-control>
            </div>
            <label className="search">
              <span className="sr-only">Chercher un joueur</span>
              <IconSearch />
              <input type="search" placeholder="Chercher" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
        </div>
        <table className="lb">
          <caption className="sr-only">Classement des joueurs, du plus haut score au plus bas</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Joueur</th>
              <th scope="col" className="col-md">Rang</th>
              <th scope="col" className="r">LP</th>
              <th scope="col" className="r">Jour</th>
              <th scope="col" className="r col-md">Games</th>
              <th scope="col" className="col-md">Winrate</th>
              <th scope="col" className="c col-md">Série</th>
              <th scope="col" className="col-wide">10 dernières</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr className="empty-row">
                <td colSpan={9}>{data.standings.length === 0 ? "Aucun joueur inscrit pour l'instant." : "Aucun joueur ne correspond."}</td>
              </tr>
            )}
            {rows.map((s) => (
              <tr key={s.player.id}>
                <td>
                  <span className="pos num">
                    {s.position}
                    {!filtered && <Movement s={s} />}
                  </span>
                </td>
                <td>
                  <div className="who">
                    <PlayerAvatar player={s.player} version={version} size={38} />
                    <div style={{ minWidth: 0 }}>
                      <PlayerLink s={s} version={version} />
                      <div className="sub">
                        <span>{ROLE_FR[s.player.role]}</span>
                        {s.live && <span className="live-badge">En game</span>}
                        <Adjusted s={s} />
                      </div>
                      <div className="mobile-meta" data-tier={s.tier ?? "NONE"}>
                        <span style={{ color: "var(--tier)", fontWeight: 600 }}>{s.rankText}</span>
                        <span className="num">{s.wins}V {s.losses}D</span>
                        {s.streak && s.streak.count >= 2 && <span className={`streak ${s.streak.kind}`}>{streakLabel(s.streak)}</span>}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="col-md">
                  <div className="rank-cell" data-tier={s.tier ?? "NONE"}>
                    <RankEmblem tier={s.tier} />
                    <span className="rank-name">{s.rankText}</span>
                  </div>
                </td>
                <td className="r">
                  <div className="lp-big num">{s.inPlacement ? "–" : s.score}</div>
                  <div style={{ fontSize: 12 }}><Delta value={s.gain} /></div>
                </td>
                <td className="r"><Delta value={s.todayDelta} /></td>
                <td className="r num col-md">
                  {s.games}
                  <div className="muted" style={{ fontSize: 12 }}>{s.wins}V {s.losses}D</div>
                </td>
                <td className="col-md"><WinrateMeter wins={s.wins} losses={s.losses} /></td>
                <td className="c col-md">
                  {s.streak ? <span className={`streak ${s.streak.kind}`}>{streakLabel(s.streak)}</span> : <span className="muted">–</span>}
                </td>
                <td className="col-wide">
                  <div className="champs">
                    {s.lastGames.map((g) => (
                      <ChampIcon key={g.matchId} champion={g.champion} version={version} result={g.win ? "W" : "L"} title={`${g.champion} — ${g.win ? "victoire" : "défaite"}`} />
                    ))}
                    {s.lastGames.length === 0 && <span className="muted" style={{ fontSize: 13 }}>Aucune game encore</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ fontSize: 12 }}>
          LP = score absolu (Fer IV 0 LP = 0, +100 par division, Maître = 2800 + LP). Le chiffre en couleur dessous = gain depuis le début du challenge.
          {data.lastSyncAt && <> Données Riot d&apos;il y a {formatDuration(Date.parse(data.generatedAt) - Date.parse(data.lastSyncAt))}.</>}
        </p>
      </section>
    </>
  );
}

/** Résumé lisible de ce qui a changé entre deux rafraîchissements (pour le toast). */
function describeChanges(prev: LeaderboardPayload, next: LeaderboardPayload): string | null {
  const parts: string[] = [];
  for (const s of next.standings) {
    const before = prev.standings.find((p) => p.player.id === s.player.id);
    if (!before) continue;
    const d = s.score - before.score;
    if (s.games !== before.games || d !== 0) parts.push(`${s.player.riotName} ${d >= 0 ? "+" : "−"}${Math.abs(d)} LP`);
    else if (!before.live && s.live) parts.push(`${s.player.riotName} lance une game`);
  }
  return parts.length ? parts.slice(0, 3).join(" · ") : null;
}
