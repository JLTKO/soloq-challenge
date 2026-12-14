import "server-only";
import Bottleneck from "bottleneck";

/** Serveur EUW : comptes et matchs sur le routage « europe », ligues et spectateur sur « euw1 ». */
export const REGIONAL = "https://europe.api.riotgames.com";
export const PLATFORM = "https://euw1.api.riotgames.com";

export class RiotKeyError extends Error {
  constructor(status: number) {
    super(
      status === 401
        ? "Clé Riot absente ou invalide (401). Colle la bonne clé dans RIOT_API_KEY sur Vercel."
        : "Clé Riot expirée ou refusée (403). Clé de développement ? Elle expire toutes les 24 h : colle la nouvelle clé dans Vercel (RIOT_API_KEY) puis redéploie.",
    );
  }
}
export class RiotRateLimitError extends Error {
  constructor(public retryAfterS: number) {
    super(`Limite Riot atteinte (429), réessayer dans ${retryAfterS} s.`);
  }
}
export class RiotBudgetError extends Error {
  constructor() {
    super("Budget de requêtes de cette synchro épuisé, la suite au prochain passage.");
  }
}

export interface RiotClientOptions {
  apiKey: string;
  /** requêtes max pour cette synchro (clé perso : 100 / 2 min au total) */
  budget?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

/** Client minimal, une instance par synchro. File d'attente + gestion 429 / 401 / 403. */
export function createRiotClient({ apiKey, budget = 80, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }: RiotClientOptions) {
  // 20 req/s max côté Riot : on reste large (1 à la fois, 120 ms d'écart).
  const limiter = new Bottleneck({ maxConcurrent: 1, minTime: 120 });
  let used = 0;

  async function get<T>(url: string, { allow404 = false } = {}): Promise<T | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (used >= budget) throw new RiotBudgetError();
      used++;
      const res = await limiter.schedule(() =>
        fetchImpl(url, { headers: { "X-Riot-Token": apiKey }, cache: "no-store", signal: AbortSignal.timeout(10_000) }),
      );
      if (res.ok) return (await res.json()) as T;
      if (res.status === 404 && allow404) return null;
      if (res.status === 401 || res.status === 403) throw new RiotKeyError(res.status);
      if (res.status === 429) {
        const retry = Number(res.headers.get("Retry-After") ?? "5") || 5;
        if (retry > 15 || attempt === 2) throw new RiotRateLimitError(retry);
        await sleep(retry * 1000);
        continue;
      }
      if (res.status >= 500 && attempt < 2) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      throw new Error(`Riot ${res.status} sur ${new URL(url).pathname}`);
    }
    throw new Error("Riot : trop d'essais");
  }

  const enc = encodeURIComponent;
  return {
    get used() {
      return used;
    },
    accountByRiotId: (name: string, tag: string) =>
      get<RiotAccount>(`${REGIONAL}/riot/account/v1/accounts/by-riot-id/${enc(name)}/${enc(tag)}`, { allow404: true }),
    summonerByPuuid: (puuid: string) => get<RiotSummoner>(`${PLATFORM}/lol/summoner/v4/summoners/by-puuid/${enc(puuid)}`, { allow404: true }),
    leagueEntries: (puuid: string) => get<RiotLeagueEntry[]>(`${PLATFORM}/lol/league/v4/entries/by-puuid/${enc(puuid)}`).then((x) => x ?? []),
    matchIds: (puuid: string, startTimeS: number, endTimeS?: number) => {
      const q = new URLSearchParams({ queue: "420", startTime: String(startTimeS), count: "100" });
      if (endTimeS) q.set("endTime", String(endTimeS));
      return get<string[]>(`${REGIONAL}/lol/match/v5/matches/by-puuid/${enc(puuid)}/ids?${q}`).then((x) => x ?? []);
    },
    match: (id: string) => get<RiotMatch>(`${REGIONAL}/lol/match/v5/matches/${enc(id)}`, { allow404: true }),
    activeGame: (puuid: string) => get<RiotActiveGame>(`${PLATFORM}/lol/spectator/v5/active-games/by-summoner/${enc(puuid)}`, { allow404: true }),
  };
}
export type RiotClient = ReturnType<typeof createRiotClient>;

/* Types réduits aux champs utilisés */
export interface RiotAccount { puuid: string; gameName: string; tagLine: string }
export interface RiotSummoner { puuid: string; profileIconId: number; summonerLevel: number }
export interface RiotLeagueEntry {
  queueType: string; tier: string; rank: string; leaguePoints: number; wins: number; losses: number; hotStreak: boolean;
}
export interface RiotMatchParticipant {
  puuid: string; riotIdGameName?: string; riotIdTagline?: string; summonerName?: string; championName: string; championId: number;
  teamId: number; teamPosition: string; individualPosition?: string; kills: number; deaths: number; assists: number;
  totalMinionsKilled: number; neutralMinionsKilled: number; win: boolean; gameEndedInEarlySurrender?: boolean;
}
export interface RiotMatch {
  metadata: { matchId: string; participants: string[] };
  info: { gameStartTimestamp: number; gameCreation: number; gameDuration: number; queueId: number; participants: RiotMatchParticipant[] };
}
export interface RiotActiveGame {
  gameId: number; gameStartTime: number; gameQueueConfigId: number;
  participants: { puuid: string; championId: number; teamId: number }[];
}
