import "server-only";
import { cache } from "react";
import { getRepo, loadDb } from "@/lib/data";
import { computeStandings, type Standing } from "@/lib/domain/standings";
import type { Challenge, Db } from "@/lib/domain/types";
import { getDdragonVersion } from "@/lib/ddragon";

/** Une seule lecture de la base par requête. */
export const getDb = cache(loadDb);
export const getVersion = cache(getDdragonVersion);

export interface LeaderboardPayload {
  challenge: Challenge;
  standings: Standing[];
  totalGames: number;
  generatedAt: string;
  lastSyncAt: string | null;
  syncOk: boolean;
}

export function buildLeaderboard(db: Db, nowMs: number, lastSyncAt: string | null, syncOk: boolean): LeaderboardPayload {
  return {
    challenge: db.challenge,
    standings: computeStandings(db, nowMs),
    totalGames: db.games.length,
    generatedAt: new Date(nowMs).toISOString(),
    lastSyncAt,
    syncOk,
  };
}

/** Dernière synchro réussie (ou dernier instantané si aucune synchro n'a encore tourné, ex. seed). */
export async function getSyncState(db: Db): Promise<{ lastSyncAt: string | null; syncOk: boolean }> {
  const log = await getRepo().listSyncLog(10).catch(() => []);
  const last = log.find((l) => l.status === "ok" || l.status === "partial");
  if (last) return { lastSyncAt: last.endedAt ?? last.startedAt, syncOk: log[0]?.status !== "error" };
  const latestSnap = db.snapshots.reduce<string | null>((m, s) => (!m || s.takenAt > m ? s.takenAt : m), null);
  return { lastSyncAt: latestSnap, syncOk: true };
}

export async function getLeaderboard(): Promise<LeaderboardPayload> {
  const db = await getDb();
  const { lastSyncAt, syncOk } = await getSyncState(db);
  return buildLeaderboard(db, Date.now(), lastSyncAt, syncOk);
}
