import { rankLabel } from "./score";
import type { Adjustment, PlayerGame, Snapshot } from "./types";

export interface ChampionLine {
  champion: string;
  games: number;
  wins: number;
  winrate: number;
  kda: number;
  lp: number;
}

export function kdaOf(k: number, d: number, a: number): number {
  return (k + a) / Math.max(1, d);
}

/** Games, winrate et KDA moyen par champion (le plus joué d'abord). */
export function championLines(games: PlayerGame[]): ChampionLine[] {
  const by = new Map<string, PlayerGame[]>();
  for (const g of games) by.set(g.champion, [...(by.get(g.champion) ?? []), g]);
  return [...by.entries()]
    .map(([champion, gs]) => {
      const wins = gs.filter((g) => g.win).length;
      const k = gs.reduce((s, g) => s + g.kills, 0), d = gs.reduce((s, g) => s + g.deaths, 0), a = gs.reduce((s, g) => s + g.assists, 0);
      return { champion, games: gs.length, wins, winrate: wins / gs.length, kda: kdaOf(k, d, a), lp: gs.reduce((s, g) => s + (g.lpDelta ?? 0), 0) };
    })
    .sort((x, y) => y.games - x.games || y.winrate - x.winrate);
}

/** Meilleur rang atteint pendant le challenge. */
export function bestSnapshot(snaps: Snapshot[], startMs: number): Snapshot | null {
  return snaps
    .filter((s) => s.score !== null && Date.parse(s.takenAt) >= startMs - 86400_000)
    .reduce<Snapshot | null>((b, s) => (!b || s.score! > b.score! ? s : b), null);
}

export interface PlayerEvent {
  at: string;
  title: string;
  detail?: string;
  kind: "up" | "down" | "gold" | "neutral";
}

/** Moments marquants : fin des placements, changements de palier/division, corrections. */
export function playerEvents(snaps: Snapshot[], adjustments: Adjustment[], startMs: number): PlayerEvent[] {
  const sorted = [...snaps].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt));
  const out: PlayerEvent[] = [];
  let prev: Snapshot | null = null;
  for (const s of sorted) {
    const t = Date.parse(s.takenAt);
    if (prev && t >= startMs) {
      if (prev.score === null && s.score !== null) {
        out.push({ at: s.takenAt, title: `Placements terminés : ${rankLabel(s.tier, s.rank)}`, kind: "gold" });
      } else if (prev.score !== null && s.score !== null && (prev.tier !== s.tier || prev.rank !== s.rank)) {
        const up = s.score > prev.score;
        out.push({ at: s.takenAt, title: `${up ? "Promotion" : "Rétrogradation"} : ${rankLabel(s.tier, s.rank)}`, detail: `depuis ${rankLabel(prev.tier, prev.rank)}`, kind: up ? "up" : "down" });
      }
    }
    prev = s;
  }
  for (const a of adjustments) {
    out.push({ at: a.createdAt, title: `Score modifié : ${a.value > 0 ? "+" : "−"}${Math.abs(a.value)} LP`, detail: a.reason, kind: "neutral" });
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
