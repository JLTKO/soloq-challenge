import { isRemake } from "@/lib/domain/filters";
import { toAbsoluteScore } from "@/lib/domain/score";
import { DIVISIONS, TIERS, type Division, type Participant, type Player, type PlayerGame, type Snapshot, type Tier } from "@/lib/domain/types";
import type { StoredMatch } from "@/lib/data/repo";
import type { RiotLeagueEntry, RiotMatch } from "./client";

/** league-v4 → instantané (entrée RANKED_SOLO_5x5, ou non classé). */
export function toSnapshot(playerId: string, entries: RiotLeagueEntry[], takenAt: string): Snapshot {
  const solo = entries.find((e) => e.queueType === "RANKED_SOLO_5x5");
  if (!solo || !TIERS.includes(solo.tier as Tier)) {
    return { playerId, takenAt, tier: null, rank: null, lp: 0, wins: solo?.wins ?? 0, losses: solo?.losses ?? 0, score: null };
  }
  const tier = solo.tier as Tier;
  const rank = DIVISIONS.includes(solo.rank as Division) ? (solo.rank as Division) : "I";
  return {
    playerId, takenAt, tier, rank, lp: solo.leaguePoints, wins: solo.wins, losses: solo.losses,
    score: toAbsoluteScore(tier, rank, solo.leaguePoints), hotStreak: solo.hotStreak,
  };
}

export function sameSnapshot(a: Snapshot | null, b: Snapshot): boolean {
  return !!a && a.tier === b.tier && a.rank === b.rank && a.lp === b.lp && a.wins === b.wins && a.losses === b.losses;
}

/** match-v5 → match stocké + une ligne par joueur du challenge présent dans la partie. */
export function toStoredMatch(m: RiotMatch, players: Player[]): { match: StoredMatch; games: PlayerGame[] } {
  const info = m.info;
  const startedAt = new Date(info.gameStartTimestamp || info.gameCreation).toISOString();
  const durationS = info.gameDuration > 100_000 ? Math.round(info.gameDuration / 1000) : info.gameDuration;
  const remake = isRemake({ durationS, earlySurrender: info.participants.some((p) => p.gameEndedInEarlySurrender) });
  const participants: Participant[] = info.participants.map((p) => ({
    puuid: p.puuid,
    riotId: p.riotIdGameName ? `${p.riotIdGameName}#${p.riotIdTagline ?? ""}` : (p.summonerName ?? "?"),
    champion: p.championName, teamId: p.teamId, role: p.teamPosition || p.individualPosition || "",
    kills: p.kills, deaths: p.deaths, assists: p.assists, cs: p.totalMinionsKilled + p.neutralMinionsKilled, win: p.win,
  }));
  const byPuuid = new Map(players.filter((p) => p.puuid).map((p) => [p.puuid!, p]));
  const games: PlayerGame[] = [];
  for (const p of info.participants) {
    const player = byPuuid.get(p.puuid);
    if (!player) continue;
    games.push({
      playerId: player.id, matchId: m.metadata.matchId, startedAt, durationS, queue: info.queueId, remake,
      champion: p.championName, championId: p.championId, role: p.teamPosition || p.individualPosition || "",
      kills: p.kills, deaths: p.deaths, assists: p.assists, cs: p.totalMinionsKilled + p.neutralMinionsKilled, win: p.win,
      lpDelta: null, lpApprox: false, lpStatus: remake ? "done" : "pending",
    });
  }
  return { match: { matchId: m.metadata.matchId, startedAt, durationS, queue: info.queueId, remake, participants, raw: m }, games };
}
