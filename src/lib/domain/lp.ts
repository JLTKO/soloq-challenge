import type { Snapshot } from "./types";

export interface PendingGame {
  matchId: string;
  startedAt: string;
  /** durée en secondes (le délai d'attente part de la fin de la game) */
  durationS?: number;
  win: boolean;
}

export interface LpAssignment {
  matchId: string;
  lpDelta: number | null;
  lpApprox: boolean;
  status: "done" | "placement";
}

/** Gain/perte « typique » utilisé pour répartir un écart sur plusieurs games. */
export const TYPICAL_LP = 20;
/** Si la ligue Riot n'a pas rattrapé les games ce délai après la fin de la dernière, on attribue quand même. */
export const PENDING_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * match-v5 ne donne pas les LP. On compare deux instantanés league-v4 :
 * - `ref` : dernier instantané pris avant la première game en attente,
 * - `current` : instantané qu'on vient de prendre.
 * Retourne null s'il faut attendre (la ligue n'a pas encore compté toutes les games).
 */
export function attributeLp(
  ref: Snapshot | null,
  current: Snapshot,
  pending: PendingGame[],
  nowMs: number,
): LpAssignment[] | null {
  if (pending.length === 0) return [];
  const sorted = [...pending].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

  // Placements : tant que l'un des deux instantanés est non classé, pas de LP attribuables
  // (la game qui termine les placements donne un rang, pas un gain).
  if (!ref || ref.score === null || current.score === null) {
    return sorted.map((g) => ({ matchId: g.matchId, lpDelta: null, lpApprox: false, status: "placement" }));
  }

  const counted = current.wins + current.losses - (ref.wins + ref.losses);
  const lastEnd = Math.max(...sorted.map((g) => Date.parse(g.startedAt) + (g.durationS ?? 0) * 1000));
  const timedOut = nowMs - lastEnd > PENDING_TIMEOUT_MS;
  if (counted < sorted.length && !timedOut) return null; // la ligue est en retard

  const delta = current.score - ref.score;
  if (sorted.length === 1) {
    return [{ matchId: sorted[0].matchId, lpDelta: delta, lpApprox: counted !== 1, status: "done" }];
  }
  return splitDelta(delta, sorted);
}

/**
 * Répartit `delta` sur plusieurs games : chaque victoire part de +TYPICAL_LP,
 * chaque défaite de −TYPICAL_LP, puis l'écart restant est réparti à parts égales.
 * La somme vaut toujours exactement `delta`.
 */
export function splitDelta(delta: number, games: PendingGame[]): LpAssignment[] {
  const n = games.length;
  const wins = games.filter((g) => g.win).length;
  const base = TYPICAL_LP * (wins - (n - wins));
  const residual = delta - base;
  const share = Math.trunc(residual / n);
  let remainder = residual - share * n;
  const out = games.map((g) => {
    let v = (g.win ? TYPICAL_LP : -TYPICAL_LP) + share;
    if (remainder !== 0) {
      const step = Math.sign(remainder);
      v += step;
      remainder -= step;
    }
    return { matchId: g.matchId, lpDelta: v, lpApprox: true, status: "done" as const };
  });
  return out;
}

/** Dernier instantané pris au plus tard à `atMs` (ou null). Liste triée ou non. */
export function snapshotAt(snaps: Snapshot[], atMs: number): Snapshot | null {
  let best: Snapshot | null = null;
  for (const s of snaps) {
    const t = Date.parse(s.takenAt);
    if (t <= atMs && (!best || t > Date.parse(best.takenAt))) best = s;
  }
  return best;
}

/**
 * Score classé de référence à `atMs` : dernier instantané classé ≤ atMs,
 * sinon le premier instantané classé après (fin des placements).
 */
export function rankedScoreAt(snaps: Snapshot[], atMs: number): number | null {
  const ranked = snaps.filter((s) => s.score !== null).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt));
  if (ranked.length === 0) return null;
  let ref: Snapshot | null = null;
  for (const s of ranked) {
    if (Date.parse(s.takenAt) <= atMs) ref = s;
    else break;
  }
  return (ref ?? ranked[0]).score;
}
