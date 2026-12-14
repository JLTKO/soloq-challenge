import { rankedScoreAt, snapshotAt } from "./lp";
import { rankLabel } from "./score";
import { parisMidnight } from "./time";
import type { Adjustment, Db, Division, LiveGame, Player, PlayerGame, Tier } from "./types";

export const PLACEMENT_GAMES = 5;

export interface Streak {
  kind: "W" | "L";
  count: number;
}

export interface Standing {
  player: Player;
  position: number;
  /** position à minuit (Paris) ; null si inconnue */
  previousPosition: number | null;
  tier: Tier | null;
  rank: Division | null;
  lp: number;
  rankText: string;
  inPlacement: boolean;
  placementPlayed: number;
  /** score absolu (+ corrections) utilisé pour le classement */
  score: number;
  rawScore: number;
  adjustmentTotal: number;
  adjustments: Adjustment[];
  /** gain depuis le début du challenge (ou fin des placements) */
  gain: number;
  todayDelta: number;
  games: number;
  wins: number;
  losses: number;
  winrate: number;
  streak: Streak | null;
  lastGames: PlayerGame[];
  live: LiveGame | null;
}

export interface StandingInput {
  player: Player;
  score: number;
  winrate: number;
  games: number;
}

/** Plus de LP d'abord, puis meilleur winrate, puis le moins de games jouées. */
export function compareStandings(a: StandingInput, b: StandingInput): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.winrate !== a.winrate) return b.winrate - a.winrate;
  if (a.games !== b.games) return a.games - b.games;
  return a.player.riotName.localeCompare(b.player.riotName, "fr");
}

export function currentStreak(games: PlayerGame[]): Streak | null {
  const sorted = [...games].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  if (sorted.length === 0) return null;
  const first = sorted[0].win;
  let count = 0;
  for (const g of sorted) {
    if (g.win !== first) break;
    count++;
  }
  return { kind: first ? "W" : "L", count };
}

/** Meilleure série de victoires et pire série de défaites. */
export function longestStreaks(games: PlayerGame[]): { bestWin: number; worstLoss: number } {
  const sorted = [...games].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  let bestWin = 0, worstLoss = 0, cur = 0, prev: boolean | null = null;
  for (const g of sorted) {
    cur = g.win === prev ? cur + 1 : 1;
    prev = g.win;
    if (g.win) bestWin = Math.max(bestWin, cur);
    else worstLoss = Math.max(worstLoss, cur);
  }
  return { bestWin, worstLoss };
}

type Computed = Omit<Standing, "position" | "previousPosition">;

function computeAt(db: Db, player: Player, atMs: number): Computed {
  const snaps = db.snapshots.filter((s) => s.playerId === player.id && Date.parse(s.takenAt) <= atMs);
  const games = db.games
    .filter((g) => g.playerId === player.id && !g.remake && Date.parse(g.startedAt) <= atMs)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const adjustments = db.adjustments.filter((a) => a.playerId === player.id && Date.parse(a.createdAt) <= atMs);
  const adjustmentTotal = adjustments.reduce((s, a) => s + a.value, 0);
  const latest = snapshotAt(snaps, atMs);
  const inPlacement = !latest || latest.score === null;
  const rawScore = inPlacement ? 0 : latest!.score!;
  const wins = games.filter((g) => g.win).length;
  const losses = games.length - wins;

  const startMs = db.challenge.startAt ? Date.parse(db.challenge.startAt) : atMs;
  const startScore = rankedScoreAt(snaps, startMs);
  const gain = inPlacement || startScore === null ? 0 : rawScore - startScore + adjustmentTotal;

  const midnight = Math.max(parisMidnight(atMs), startMs);
  const dayStartScore = rankedScoreAt(snaps, midnight);
  const todayAdj = adjustments.filter((a) => Date.parse(a.createdAt) >= midnight).reduce((s, a) => s + a.value, 0);
  const todayDelta = inPlacement || dayStartScore === null ? 0 : rawScore - dayStartScore + todayAdj;

  return {
    player,
    tier: latest?.tier ?? null,
    rank: latest?.rank ?? null,
    lp: latest?.lp ?? 0,
    rankText: inPlacement
      ? `En placement (${Math.min(games.length, PLACEMENT_GAMES)}/${PLACEMENT_GAMES})`
      : rankLabel(latest!.tier, latest!.rank),
    inPlacement,
    placementPlayed: Math.min(games.length, PLACEMENT_GAMES),
    score: rawScore + adjustmentTotal,
    rawScore,
    adjustmentTotal,
    adjustments,
    gain,
    todayDelta,
    games: games.length,
    wins,
    losses,
    winrate: games.length ? wins / games.length : 0,
    streak: currentStreak(games),
    lastGames: games.slice(0, 10),
    live: db.live.find((l) => l.playerId === player.id) ?? null,
  };
}

function order(rows: Computed[]): Computed[] {
  return [...rows].sort(compareStandings);
}

/** Classement complet. Les games de `db.games` doivent déjà être filtrées sur la période. */
export function computeStandings(db: Db, nowMs: number): Standing[] {
  const players = db.players.filter((p) => p.active);
  const now = order(players.map((p) => computeAt(db, p, nowMs)));
  const midnight = parisMidnight(nowMs);
  const started = db.challenge.startAt && Date.parse(db.challenge.startAt) < midnight;
  const before = started ? order(players.map((p) => computeAt(db, p, midnight - 1))) : null;
  return now.map((row, i) => {
    const prev = before ? before.findIndex((b) => b.player.id === row.player.id) : -1;
    return { ...row, position: i + 1, previousPosition: prev >= 0 ? prev + 1 : null };
  });
}

/** Courbe du score absolu (avec corrections) d'un joueur au fil du challenge. */
export function scoreSeries(db: Db, playerId: string): { t: number; score: number }[] {
  const startMs = db.challenge.startAt ? Date.parse(db.challenge.startAt) : 0;
  const snaps = db.snapshots
    .filter((s) => s.playerId === playerId && s.score !== null)
    .sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt));
  const adj = db.adjustments.filter((a) => a.playerId === playerId);
  const points: { t: number; score: number }[] = [];
  const adjAt = (t: number) => adj.filter((a) => Date.parse(a.createdAt) <= t).reduce((s, a) => s + a.value, 0);
  const startScore = rankedScoreAt(snaps, startMs);
  if (startScore !== null) points.push({ t: startMs, score: startScore + adjAt(startMs) });
  for (const s of snaps) {
    const t = Date.parse(s.takenAt);
    if (t > startMs) points.push({ t, score: s.score! + adjAt(t) });
  }
  for (const a of adj) {
    const t = Date.parse(a.createdAt);
    if (t > startMs) {
      const base = snapshotAt(snaps, t)?.score ?? startScore;
      if (base !== null && base !== undefined) points.push({ t, score: base + adjAt(t) });
    }
  }
  return points.sort((a, b) => a.t - b.t);
}

export function streakLabel(s: Streak | null): string {
  if (!s) return "–";
  return `${s.count}${s.kind === "W" ? "V" : "D"}`;
}
