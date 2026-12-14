export const SOLO_QUEUE = 420;
export const REMAKE_MAX_SECONDS = 5 * 60;

export interface MatchLike {
  queue: number;
  /** epoch ms du début de la game */
  startMs: number;
  durationS: number;
  earlySurrender: boolean;
}

export function isRemake(m: Pick<MatchLike, "durationS" | "earlySurrender">): boolean {
  return m.earlySurrender || m.durationS < REMAKE_MAX_SECONDS;
}

export function isInPeriod(startMs: number, startAt: string | null, endAt: string | null): boolean {
  if (!startAt) return false;
  const s = Date.parse(startAt);
  const e = endAt ? Date.parse(endAt) : Infinity;
  return startMs >= s && startMs < e;
}

/** Une game compte si : queue 420, commencée pendant le challenge, pas un remake. */
export function countsForChallenge(m: MatchLike, startAt: string | null, endAt: string | null): boolean {
  return m.queue === SOLO_QUEUE && isInPeriod(m.startMs, startAt, endAt) && !isRemake(m);
}
