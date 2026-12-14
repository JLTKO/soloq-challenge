export const TIERS = [
  "IRON",
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "EMERALD",
  "DIAMOND",
  "MASTER",
  "GRANDMASTER",
  "CHALLENGER",
] as const;
export type Tier = (typeof TIERS)[number];
export const DIVISIONS = ["IV", "III", "II", "I"] as const;
export type Division = (typeof DIVISIONS)[number];

export const ROLES = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"] as const;
export type Role = (typeof ROLES)[number];

export interface Challenge {
  name: string;
  /** ISO UTC, null tant que la date n'est pas annoncée */
  startAt: string | null;
  endAt: string | null;
  prize: string;
  rules: string;
}

export interface Player {
  id: string;
  slug: string;
  riotName: string;
  riotTag: string;
  puuid: string | null;
  role: Role;
  color: string;
  active: boolean;
  profileIconId: number | null;
}

/** Instantané league-v4 (file solo). tier null = non classé / en placement. */
export interface Snapshot {
  playerId: string;
  takenAt: string;
  tier: Tier | null;
  rank: Division | null;
  lp: number;
  wins: number;
  losses: number;
  /** score absolu, null si non classé */
  score: number | null;
  hotStreak?: boolean;
}

export type LpStatus = "pending" | "done" | "placement";

export interface PlayerGame {
  playerId: string;
  matchId: string;
  startedAt: string;
  durationS: number;
  queue: number;
  remake: boolean;
  champion: string;
  championId: number;
  role: string;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  win: boolean;
  lpDelta: number | null;
  lpApprox: boolean;
  lpStatus: LpStatus;
}

export interface Adjustment {
  id: string;
  playerId: string;
  value: number;
  reason: string;
  createdAt: string;
}

export interface LiveGame {
  playerId: string;
  gameId: string;
  championId: number;
  champion: string | null;
  startedAt: string | null;
  checkedAt: string;
}

export interface SyncLogEntry {
  id: string;
  startedAt: string;
  endedAt: string | null;
  status: "ok" | "error" | "partial" | "skipped" | "running";
  requests: number;
  message: string | null;
}

export interface Participant {
  puuid: string;
  riotId: string;
  champion: string;
  teamId: number;
  role: string;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  win: boolean;
}

/** Tout ce qu'il faut pour calculer les pages (quelques centaines de lignes au plus). */
export interface Db {
  challenge: Challenge;
  players: Player[];
  snapshots: Snapshot[];
  games: PlayerGame[];
  adjustments: Adjustment[];
  live: LiveGame[];
}
